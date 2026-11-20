/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatTooltip, MatTooltipModule } from '@angular/material/tooltip';
import { User } from '@core/models/user';
import { AvatarComponent } from '@shared/components/avatar.component';
import { MenuComponent } from '@shared/components/menu.component';
import { StylingComponent } from '@shared/components/styling.component';

/**
 * Dashboard navigation bar component.
 */
@Component({
  selector: 'app-navbar',
  imports: [
    MatToolbarModule,
    MatButtonModule,
    MatIconModule,
    MatMenuModule,
    MatTooltipModule,
    MenuComponent,
    StylingComponent,
    AvatarComponent,
  ],
  host: {
    class: 'primary-container-surface',
  },
  styles: `
    :host {
      display: block;
      width: 100%;
      position: relative;
      z-index: 20;
    }

    mat-toolbar {
      height: var(--app-navbar-height);
      min-height: var(--app-navbar-height);
      padding: 0 12px;
      gap: 8px;
      background-color: inherit;
      color: inherit;
      border-bottom: 1px solid var(--app-chrome-border);
      box-shadow: var(--app-shadow);

      --mat-icon-button-state-layer-size: 34px;
      --mat-icon-button-icon-size: 20px;
      --mdc-icon-button-state-layer-size: 34px;
      --mdc-icon-button-icon-size: 20px;
      --mat-text-button-container-height: 32px;
      --mdc-text-button-container-height: 32px;
    }

    .spacer {
      flex: 1 1 auto;
    }

    .logo {
      height: 28px;
      object-fit: contain;
    }

    .app-display-title {
      font-size: 17px;
      line-height: 1;
    }

    .nav-actions {
      display: flex;
      align-items: center;
      gap: 2px;

      app-appearance-toggle {
        display: inline-flex;
        align-items: center;
        justify-content: center;
      }
    }

    .nav-divider {
      width: 1px;
      height: 20px;
      margin: 0 4px;
      background-color: var(--app-chrome-divider);
    }

    ::ng-deep mat-toolbar {
      .mat-mdc-icon-button {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 34px;
        height: 34px;
        padding: 0;

        .mat-icon {
          font-size: 20px;
          width: 20px;
          height: 20px;
          line-height: 20px;
        }

        .mat-mdc-button-touch-target {
          width: 34px;
          height: 34px;
        }
      }

      .mat-mdc-button {
        height: 32px;
        min-height: 32px;
        padding: 0 10px;
        font-size: 13px;

        .mat-icon {
          font-size: 18px;
          width: 18px;
          height: 18px;
          margin-right: 6px;
        }

        .mat-mdc-button-touch-target {
          height: 32px;
        }
      }
    }

    .picture-button {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 34px !important;
      height: 34px !important;
      padding: 0 !important;
      margin-left: 2px;
    }
  `,
  template: `
    <mat-toolbar>
      <button
        #sidebarTooltip="matTooltip"
        matIconButton
        type="button"
        (click)="onToggleSidebar(sidebarTooltip)"
        [matTooltip]="sidebarOpen() ? closeSidebarLabel : openSidebarLabel"
        [attr.aria-label]="sidebarOpen() ? closeSidebarLabel : openSidebarLabel"
        [attr.aria-expanded]="sidebarOpen()"
      >
        <mat-icon aria-hidden="true">{{ sidebarOpen() ? 'menu_open' : 'menu' }}</mat-icon>
      </button>

      <img src="logo-alt.png" alt="" aria-hidden="true" class="logo" />
      <span class="app-display-title">UBUMonitor<span class="title-suffix">Web</span></span>

      <span class="spacer"></span>

      <div class="nav-actions">
        <button matButton type="button" (click)="save.emit()" i18n>
          <mat-icon aria-hidden="true">save</mat-icon> Save
        </button>

        <button matButton type="button" (click)="openPreferences.emit()" i18n>
          <mat-icon aria-hidden="true">tune</mat-icon> Preferences
        </button>

        <span class="nav-divider" aria-hidden="true"></span>

        <app-appearance-toggle />

        <button
          mat-icon-button
          type="button"
          class="picture-button"
          [matMenuTriggerFor]="userMenu.menu()"
          [attr.aria-label]="user().fullName"
        >
          <app-avatar [data]="user()" [size]="28" />
        </button>
      </div>

      <app-menu #userMenu [title]="user().fullName">
        <button mat-menu-item (click)="changeCourse.emit()">
          <mat-icon aria-hidden="true">swap_horiz</mat-icon>
          <span i18n>Change course</span>
        </button>
        <button mat-menu-item (click)="logout.emit()">
          <mat-icon aria-hidden="true">logout</mat-icon>
          <span i18n>Logout</span>
        </button>
      </app-menu>
    </mat-toolbar>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NavbarComponent {
  /** Authenticated user. */
  readonly user = input.required<User>();

  /** Whether the navigation sidebar is currently open. */
  readonly sidebarOpen = input(false);

  /** Course change event. */
  readonly changeCourse = output<void>();

  /** Logout event. */
  readonly logout = output<void>();

  /** Sidebar toggle event. */
  readonly toggleSidebar = output<void>();

  /** Open user preferences event. */
  readonly openPreferences = output<void>();

  /** Save current state event. */
  readonly save = output<void>();

  protected readonly openSidebarLabel = $localize`Open sidebar`;
  protected readonly closeSidebarLabel = $localize`Close sidebar`;

  /**
   * Emits the sidebar toggle event and refreshes the tooltip label if needed.
   *
   * @param tooltip Reference to the sidebar toggle button's Material tooltip directive.
   */
  protected onToggleSidebar(tooltip: MatTooltip): void {
    this.toggleSidebar.emit();
    queueMicrotask(() => tooltip.show(0));
  }
}
