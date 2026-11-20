/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { NgTemplateOutlet } from '@angular/common';
import {
  Component,
  computed,
  effect,
  inject,
  isDevMode,
  signal,
  TemplateRef,
  untracked,
  viewChild,
  WritableSignal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { form, FormField, required } from '@angular/forms/signals';
import { MatAutocompleteModule, MatAutocompleteTrigger } from '@angular/material/autocomplete';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { ActivatedRoute, Params, Router } from '@angular/router';
import { useSnack } from '@core/composables/snack';
import { AppError } from '@core/interceptors/app-error';
import { SiteConfig } from '@core/models/site-config';
import { getURIParam, resolveRelativeLinks } from '@core/utils/string.utils';
import { url } from '@core/validators/url-validator';
import { ModalWindowComponent } from '@shared/components/modal-window.component';
import { StylingComponent } from '@shared/components/styling.component';
import { Observable } from 'rxjs';
import { LoginStore } from './login.store';

/**
 * Data context passed to the reusable Moodle notice dialog template.
 */
type ExternalNoticeContext = {
  title: string;
  subtitle: string;
  logoUrl?: string | null;
  htmlContent: string;
  isMaintenance?: boolean;
  isExternal?: boolean;
};

/**
 * Data context passed to the shared login card header template.
 */
type CardHeaderContext = {
  logo?: string | null;
  alt: string;
  title: string;
  showInfo: boolean;
};

/**
 * Multi-step authentication page supporting Moodle site discovery, standard credentials,
 * Single Sign-On (SSO), and external Moodle notice modals (maintenance & login instructions).
 */
@Component({
  selector: 'app-login-page',
  imports: [
    NgTemplateOutlet,
    FormField,
    MatFormFieldModule,
    MatInputModule,
    MatAutocompleteModule,
    MatButtonModule,
    MatCheckboxModule,
    MatDialogModule,
    MatIconModule,
    MatProgressSpinnerModule,
    StylingComponent,
    ModalWindowComponent,
  ],
  providers: [LoginStore],
  templateUrl: './login.component.html',
  styleUrl: './login.component.scss',
})
export class LoginComponent {
  private readonly snack = useSnack();
  private readonly dialog = inject(MatDialog);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly store = inject(LoginStore);
  protected readonly isDevMode = isDevMode;

  private readonly externalNoticeDialog =
    viewChild.required<TemplateRef<ExternalNoticeContext>>('externalNoticeDialog');

  protected readonly passwordVisible = signal(false);
  protected readonly showAllSites = signal(false);
  protected readonly showAllUsernames = signal(false);
  protected readonly isConflict = signal(false);

  /**
   * Localized accessible label and tooltip for toggling password visibility.
   */
  protected readonly passwordToggleLabel = computed(() =>
    this.passwordVisible() ? $localize`Hide` : $localize`Show`,
  );

  private conflictSiteUrl = '';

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

      if (siteConfig?.loginStatus === 'MAINTENANCE') {
        const remoteHtml = untracked(() => this.store.parsedMaintenanceMessage());

        this.openMaintenanceNotice(siteConfig, remoteHtml)
          .afterClosed()
          .subscribe(() => this.onStepBack());
      }
    });

    // Listen for SSO return query parameters containing the authentication token
    this.route.queryParams
      .pipe(takeUntilDestroyed())
      .subscribe((params) => this.onSsoLoginReturn(params));
  }

  /**
   * Builds a typed context object for the shared card header template.
   *
   * @param title Heading displayed below the logo.
   * @param showInfo Whether to display the corner login instructions button.
   * @param logo Optional remote site logo URL.
   * @param alt Alternative text for the logo image.
   * @returns Typed {@link CardHeaderContext} object.
   */
  protected buildHeaderContext(
    title: string,
    showInfo: boolean,
    logo?: string | null,
    alt = title,
  ): CardHeaderContext {
    return { logo, alt, title, showInfo };
  }

  /**
   * Opens the maintenance modal using the resolved platform notice or a localized fallback.
   *
   * @param siteConfig Target site configuration, defaulting to the active store configuration.
   * @param resolvedHtml Pre-resolved maintenance HTML, defaulting to the active store notice.
   * @returns Reference to the opened Material dialog.
   */
  protected openMaintenanceNotice(
    siteConfig: SiteConfig | null = this.store.siteConfig(),
    resolvedHtml: string | undefined = this.store.parsedMaintenanceMessage(),
  ): MatDialogRef<unknown> {
    const fallbackMessage = $localize`This Moodle site is currently undergoing maintenance.`;

    return this.openExternalNotice({
      title: siteConfig?.siteName ?? this.store.model().site.trim(),
      subtitle: $localize`Site is in maintenance mode`,
      logoUrl: siteConfig?.siteLogo,
      htmlContent: resolvedHtml ?? `<p>${fallbackMessage}</p>`,
      isMaintenance: true,
      isExternal: Boolean(resolvedHtml),
    });
  }

  /**
   * Queries the entered Moodle site without advancing steps and previews its maintenance modal.
   */
  protected previewSiteMaintenance(): void {
    this.store.discover(false).subscribe({
      next: (siteConfig) => {
        const rawMessage = siteConfig.maintenanceMessage;
        const resolvedHtml = rawMessage
          ? resolveRelativeLinks(rawMessage, this.store.model().site.trim())
          : undefined;

        this.openMaintenanceNotice(siteConfig, resolvedHtml);
      },
      error: (err: AppError) => this.snack(err.message),
    });
  }

  /**
   * Falls back to the default application logo when a remote site logo fails to load.
   *
   * @param img Target image element that triggered the error.
   */
  protected onLogoError(img: HTMLImageElement): void {
    if (!img.src.endsWith('logo.png')) {
      img.src = 'logo.png';
    }
    img.classList.add('loaded');
  }

  /**
   * Redirects the browser to the Moodle logout endpoint to clear conflicting web sessions.
   */
  protected redirectToLogout(): void {
    window.location.href = `${this.conflictSiteUrl}/login/logout.php`;
  }

  /**
   * Returns to the site discovery step and clears any active SSO conflict state.
   */
  protected onStepBack(): void {
    this.isConflict.set(false);
    this.store.stepBack();
  }

  /**
   * Opens the modal displaying the Moodle site's login instructions.
   */
  protected openLoginInstructions(): void {
    const siteConfig = this.store.siteConfig();
    const htmlContent = this.store.parsedLoginInstructions();
    if (!siteConfig || !htmlContent) return;

    this.openExternalNotice({
      title: siteConfig.siteName,
      subtitle: $localize`Login instructions`,
      logoUrl: siteConfig.siteLogo,
      htmlContent,
      isExternal: true,
    });
  }

  /**
   * Opens the shared fixed-size modal window for Moodle notices.
   *
   * @param data Context data rendered inside the modal template.
   * @returns Reference to the opened Material dialog.
   */
  private openExternalNotice(data: ExternalNoticeContext): MatDialogRef<unknown> {
    return this.dialog.open(this.externalNoticeDialog(), {
      width: '90vw',
      maxWidth: '480px',
      maxHeight: '82vh',
      data,
    });
  }

  /**
   * Toggles an autocomplete dropdown panel, showing all saved entries when opened via its button.
   *
   * @param event Click event to stop from propagating to the input field.
   * @param trigger Material autocomplete trigger associated with the input.
   * @param showAll Signal controlling whether unfiltered saved items are displayed.
   */
  protected toggleDropdown(
    event: Event,
    trigger: MatAutocompleteTrigger,
    showAll: WritableSignal<boolean>,
  ): void {
    event.stopPropagation();

    if (trigger.panelOpen) {
      trigger.closePanel();
      return;
    }

    showAll.set(true);
    trigger.openPanel();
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
    if (this.store.loading()) return;
    this.store.startSsoLogin();
  }

  /**
   * Guards form submission against duplicate requests while loading and reports errors via snackbar.
   *
   * @param event Form submission event.
   * @param action Store observable operation to execute.
   */
  private submitAction(event: Event, action: () => Observable<unknown>): void {
    event.preventDefault();
    if (this.store.loading()) return;
    action().subscribe({ error: (err: AppError) => this.snack(err.message) });
  }

  /**
   * Processes the SSO callback query parameter containing the authentication token.
   *
   * @param params Active route query parameters.
   */
  private onSsoLoginReturn(params: Params): void {
    const token = getURIParam(params['link'], 'token');
    if (!token) return;

    this.store.loginSso(token).subscribe({
      error: (err: AppError) => {
        this.snack(err.message);

        if (err.status === 409) {
          this.isConflict.set(true);
          this.conflictSiteUrl = this.store.model().site;
        }

        this.router.navigate([], {
          relativeTo: this.route,
          queryParams: { link: null },
          queryParamsHandling: 'merge',
          replaceUrl: true,
        });
      },
    });
  }
}
