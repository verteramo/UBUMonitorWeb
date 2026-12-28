/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  TemplateRef,
  computed,
  effect,
  inject,
  isDevMode,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { FormField, form, required } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTooltipModule } from '@angular/material/tooltip';
import { AppError } from '@core/interceptors/app-error';
import { Site } from '@core/models/site';
import { PlatformService } from '@core/platform/platform.service';
import { AppearanceComponent } from '@shared/components/appearance.component';
import { ExternalContentComponent } from '@shared/components/external-content.component';
import { PictureComponent } from '@shared/components/picture.component';
import { useDialog } from '@shared/composables/dialog';
import { useSnack } from '@shared/composables/snack';
import { ModalWindowComponent } from '@shared/dialogs/modal-window.component';
import { AutocompleteDirective } from '@shared/directives/autocomplete.directive';
import { cleanUrl, getURIParam } from '@shared/utils/string.util';
import { url } from '@shared/validators/url.validator';
import { Observable, catchError, finalize, of } from 'rxjs';
import { LoginStore } from './login.store';

/**
 * Data context passed to the reusable Moodle notice and conflict dialog template.
 */
type NoticeDialogContext = {
  title: string;
  subtitle: string;
  logoUrl?: string | null;
  htmlContent?: string | null;
  fallbackMessage?: string;
  logoutUrl?: string | null;
};

/**
 * Data context passed to the shared login card header template.
 */
type CardHeaderContext = {
  logo?: string | null;
  title: string;
  isShowInfo: boolean;
};

/**
 * Multi-step authentication page supporting Moodle site discovery, standard credentials,
 * Single Sign-On (SSO), and Moodle notice modals (maintenance, login instructions, & session conflicts).
 */
@Component({
  selector: 'app-login-page',
  imports: [
    NgTemplateOutlet,
    FormField,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatCheckboxModule,
    MatIconModule,
    MatProgressSpinnerModule,
    MatTooltipModule,
    AppearanceComponent,
    ModalWindowComponent,
    PictureComponent,
    ExternalContentComponent,
    AutocompleteDirective,
  ],
  providers: [LoginStore],
  templateUrl: './login.component.html',
  styleUrl: './login.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoginComponent {
  private readonly snack = useSnack();
  private readonly dialog = useDialog({
    maxWidth: '480px',
    maxHeight: '82vh',
  });
  private readonly platformService = inject(PlatformService);
  private readonly consumedTokens = new Set<string>();

  protected readonly store = inject(LoginStore);
  protected readonly isDevMode = isDevMode;

  private readonly externalNoticeDialog =
    viewChild.required<TemplateRef<NoticeDialogContext>>('externalNoticeDialog');

  protected readonly isPasswordVisible = signal(false);
  protected readonly isSsoLoading = signal(false);

  /**
   * Normalizes a site input string by trimming whitespace, lowercasing, and stripping protocol/trailing slashes.
   */
  protected readonly normalizeSiteQuery = (raw: string): string =>
    cleanUrl(raw.trim().toLowerCase());

  /**
   * Localized accessible label and tooltip for toggling password visibility.
   */
  protected readonly passwordToggleLabel = computed(() =>
    this.isPasswordVisible() ? $localize`:@@login.hide:Hide` : $localize`:@@login.show:Show`,
  );

  /**
   * Signal Forms model bound to {@link LoginStore.model}.
   */
  protected readonly loginForm = form(this.store.model, (schema) => {
    url(schema.site);
    required(schema.username);
    required(schema.password);
  });

  constructor() {
    // Automatically open the maintenance modal whenever a discovered site reports MAINTENANCE
    effect(() => {
      const siteConfig = this.store.siteConfig();

      if (siteConfig?.status === 'MAINTENANCE') {
        const remoteHtml = untracked(() => siteConfig.maintenanceMessage);

        this.openMaintenanceNotice(siteConfig, remoteHtml)
          .afterClosed()
          .subscribe(() => this.onStepBack());
      }
    });

    // Reactively consume any pending deep link captured by PlatformService and extract the SSO token
    effect(() => {
      if (this.platformService.pendingDeepLink() === null) return;

      const link = this.platformService.consumePendingDeepLink();
      const token = link ? getURIParam(link, 'token') : null;
      if (token) {
        untracked(() => this.consumeSsoToken(token));
      }
    });
  }

  /**
   * Builds a typed context object for the shared card header template.
   *
   * @param title Heading displayed below the logo.
   * @param isShowInfo Whether to display the corner login instructions button.
   * @param logo Logo URL (App logo in discovery, or the remote Moodle site logo in step 2).
   * @returns Typed {@link CardHeaderContext} object.
   */
  protected buildHeaderContext(
    title: string,
    isShowInfo: boolean,
    logo?: string | null,
  ): CardHeaderContext {
    return { logo, title, isShowInfo };
  }

  /**
   * Opens the maintenance modal using the site's external maintenance HTML when present,
   * or a localized application fallback message when `maintenanceMessage` is null/absent.
   *
   * @param siteConfig Target site configuration, defaulting to the active store configuration.
   * @param maintenanceMessage Maintenance HTML ready for rendering, defaulting to the active site configuration.
   * @returns Reference to the opened Material dialog.
   */
  protected openMaintenanceNotice(
    siteConfig: Site | null = this.store.siteConfig(),
    maintenanceMessage: string | null | undefined = siteConfig?.maintenanceMessage,
  ): MatDialogRef<unknown> {
    const hasMaintenanceMessage = maintenanceMessage != null;

    return this.openNoticeDialog({
      title: siteConfig?.name ?? this.store.model().site.trim(),
      subtitle: $localize`:@@login.siteIsInMaintenance:Site is in maintenance mode`,
      logoUrl: siteConfig?.logo,
      htmlContent: hasMaintenanceMessage ? maintenanceMessage : null,
      fallbackMessage: hasMaintenanceMessage
        ? undefined
        : $localize`:@@login.thisMoodleSiteIs:This Moodle site is currently undergoing maintenance.`,
    });
  }

  /**
   * Opens the session conflict modal instructing the user to log out of Moodle
   * in their external browser to regenerate the session token.
   *
   * @param siteConfig Target site configuration providing name, logo, and logout URL.
   * @returns Reference to the opened Material dialog.
   */
  protected openConflictNotice(
    siteConfig: Site | null = this.store.siteConfig(),
  ): MatDialogRef<unknown> {
    return this.openNoticeDialog({
      title: siteConfig?.name ?? this.store.model().site.trim(),
      subtitle: $localize`:@@login.sessionConflict:Session conflict`,
      logoUrl: siteConfig?.logo,
      fallbackMessage: $localize`:@@login.loggingOutOfThe:Logging out of the Moodle website is required to regenerate the token.`,
      logoutUrl: siteConfig?.logoutUrl,
    });
  }

  /**
   * Queries the entered Moodle site without advancing steps and previews its maintenance modal.
   */
  protected onPreviewSiteMaintenance(): void {
    this.store.discover(false).subscribe({
      next: (siteConfig) => {
        this.openMaintenanceNotice(siteConfig, siteConfig.maintenanceMessage);
      },
      error: (err: AppError) => this.snack(err.message),
    });
  }

  /**
   * Opens the Moodle logout URL via {@link PlatformService.openExternalUrl} so both
   * web browsers and Tauri desktop wrappers launch the external browser cleanly.
   *
   * @param event Click event from the anchor element.
   * @param logoutUrl Moodle logout endpoint URL.
   */
  protected onOpenLogoutUrl(event: Event, logoutUrl: string): void {
    event.preventDefault();
    void this.platformService.openExternalUrl(logoutUrl);
  }

  /**
   * Returns to the site discovery step.
   */
  protected onStepBack(): void {
    this.store.stepBack();
  }

  /**
   * Opens the modal displaying the Moodle site's login instructions.
   */
  protected onOpenLoginInstructions(): void {
    const siteConfig = this.store.siteConfig();
    const htmlContent = siteConfig?.loginInstructions;
    if (!siteConfig || htmlContent == null) return;

    this.openNoticeDialog({
      title: siteConfig.name,
      subtitle: $localize`:@@common.loginInstructions:Login instructions`,
      logoUrl: siteConfig.logo,
      htmlContent,
    });
  }

  /**
   * Toggles the visibility state of the password input field.
   */
  protected onTogglePasswordVisibility(): void {
    this.isPasswordVisible.update((visible) => !visible);
  }

  /**
   * Restores the site URL from saved preferences.
   */
  protected onRestoreSite(): void {
    this.store.restoreSite();
  }

  /**
   * Resets the site URL field to its initial empty state.
   */
  protected onCleanSite(): void {
    this.store.cleanSite();
  }

  /**
   * Restores the username from saved preferences.
   */
  protected onRestoreUsername(): void {
    this.store.restoreUsername();
  }

  /**
   * Resets the username field to its initial empty state.
   */
  protected onCleanUsername(): void {
    this.store.cleanUsername();
  }

  /**
   * Submits the Moodle site URL for configuration discovery.
   *
   * @param event Form submission event.
   */
  protected onDiscover(event: Event): void {
    this.submitAction(event, () => this.store.discover());
  }

  /**
   * Submits username and password credentials for authentication.
   *
   * @param event Form submission event.
   */
  protected onLogin(event: Event): void {
    this.submitAction(event, () => this.store.login());
  }

  /**
   * Initiates the external SSO login redirect flow.
   *
   * @param event Form submission event.
   */
  protected onSsoLogin(event: Event): void {
    event.preventDefault();
    if (this.store.isLoading()) return;
    this.store.startSsoLogin();
  }

  /**
   * Opens the shared fixed-size modal window for Moodle notices.
   *
   * @param data Context data rendered inside the modal template.
   * @returns Reference to the opened Material dialog.
   */
  private openNoticeDialog(data: NoticeDialogContext): MatDialogRef<unknown> {
    return this.dialog.open(this.externalNoticeDialog(), { data });
  }

  /**
   * Guards form submission against duplicate requests while loading and reports errors via snackbar.
   *
   * @param event Form submission event.
   * @param action Store observable operation to execute.
   */
  private submitAction(event: Event, action: () => Observable<unknown>): void {
    event.preventDefault();
    if (this.store.isLoading()) return;
    action().subscribe({
      error: (err: AppError) => {
        if (err.status === 409) {
          this.handleConflictError();
        } else {
          this.snack(err.message);
        }
      },
    });
  }

  /**
   * Consumes a single-use SSO token and completes authentication via {@link LoginStore.loginSso}.
   *
   * @param token Encoded SSO payload extracted from the callback URI.
   */
  private consumeSsoToken(token: string): void {
    if (this.consumedTokens.has(token)) return;
    this.consumedTokens.add(token);
    this.isSsoLoading.set(true);

    this.store
      .loginSso(token)
      .pipe(finalize(() => this.isSsoLoading.set(false)))
      .subscribe({
        error: (err: AppError) => {
          if (err.status === 409) {
            this.handleConflictError();
          } else {
            this.snack(err.message);
          }
        },
      });
  }

  /**
   * Resolves the target site configuration (discovering it if absent during cold SSO)
   * and displays the session conflict modal with the Moodle logout link.
   */
  private handleConflictError(): void {
    const existingConfig = this.store.siteConfig();
    if (existingConfig) {
      this.openConflictNotice(existingConfig);
      return;
    }

    const siteUrl = this.store.model().site.trim();
    if (!siteUrl) {
      this.openConflictNotice(null);
      return;
    }

    this.store
      .discover(false)
      .pipe(catchError(() => of(null)))
      .subscribe((siteConfig) => this.openConflictNotice(siteConfig));
  }
}
