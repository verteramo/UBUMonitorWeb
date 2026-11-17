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
import { User } from '@core/models/user';
import { AppearanceToggleComponent } from '@shared/components/appearance-toggle.component';
import { AvatarComponent } from '@shared/components/avatar.component';
import { MenuComponent } from '@shared/components/menu.component';

/** Dashboard navigation bar component. */
@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [
    MatToolbarModule,
    MatButtonModule,
    MatIconModule,
    MatMenuModule,
    MenuComponent,
    AppearanceToggleComponent,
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
      height: 46px;
      min-height: 46px;
      padding: 0 12px;
      gap: 8px;
      background-color: var(--mat-sys-primary-container);
      color: var(--mat-sys-on-primary-container);
      border-bottom: 1px solid
        color-mix(in srgb, var(--mat-sys-on-primary-container) 24%, var(--mat-sys-outline) 50%);
      box-shadow:
        inset 0 1px 0 color-mix(in srgb, #ffffff 16%, transparent),
        0 1px 3px rgba(0, 0, 0, 0.14);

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

    .title {
      font-family:
        'Bahnschrift', 'DIN Alternate', 'Outfit', 'Plus Jakarta Sans', 'Segoe UI', system-ui,
        sans-serif;
      font-size: 17px;
      font-weight: 700;
      letter-spacing: 0.3px;
      line-height: 1;
      user-select: none;

      .title-suffix {
        font-weight: 400;
        opacity: 0.82;
        margin-left: 1px;
      }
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
      background-color: color-mix(in srgb, var(--mat-sys-on-primary-container) 24%, transparent);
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

      app-avatar {
        width: 28px;
        height: 28px;
        display: flex;
        align-items: center;
        justify-content: center;
      }
    }
  `,
  template: `
    <mat-toolbar>
      <button matIconButton (click)="toggleSidebar.emit()" i18n-title title="Open sidebar">
        <mat-icon>menu</mat-icon>
      </button>

      <img src="logo-alt.png" alt="UBUMonitorWeb" class="logo" />
      <span class="title">UBUMonitor<span class="title-suffix">Web</span></span>

      <span class="spacer"></span>

      <div class="nav-actions">
        <button matButton (click)="save.emit()" i18n><mat-icon>save</mat-icon> Save</button>

        <button matButton (click)="openPreferences.emit()" i18n>
          <mat-icon>tune</mat-icon> Preferences
        </button>

        <span class="nav-divider" aria-hidden="true"></span>

        <app-appearance-toggle />

        <button mat-icon-button [matMenuTriggerFor]="userMenu.menu()" class="picture-button">
          <app-avatar [data]="user()" />
        </button>
      </div>

      <app-menu #userMenu [title]="user().fullName">
        <button mat-menu-item (click)="changeCourse.emit()">
          <mat-icon>swap_horiz</mat-icon>
          <span i18n>Change course</span>
        </button>
        <button mat-menu-item (click)="logout.emit()">
          <mat-icon>logout</mat-icon>
          <span i18n>Logout</span>
        </button>
      </app-menu>
    </mat-toolbar>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NavbarComponent {
  /** Authenticated user. */
  user = input.required<User>();

  /** Course change event. */
  changeCourse = output<void>();

  /** Logout event. */
  logout = output<void>();

  /** Sidebar toggle event. */
  toggleSidebar = output<void>();

  /** Open user preferences event. */
  openPreferences = output<void>();

  /** Save current state event. */
  save = output<void>();
}
