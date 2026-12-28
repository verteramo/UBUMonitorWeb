/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatDividerModule } from '@angular/material/divider';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatTooltip, MatTooltipModule } from '@angular/material/tooltip';
import { Course } from '@core/models/course';
import { User } from '@core/models/user';
import { AppearanceComponent } from '@shared/components/appearance.component';
import { AvatarComponent } from '@shared/components/avatar.component';
import { SnapshotSelectorComponent } from '@shared/components/snapshot-selector.component';
import { UserProfileDialogComponent } from '@shared/dialogs/user-profile-dialog.component';

/**
 * Dashboard navigation bar component built with a standard Angular Material toolbar.
 */
@Component({
  selector: 'app-navbar',
  imports: [
    MatToolbarModule,
    MatButtonModule,
    MatDialogModule,
    MatDividerModule,
    MatIconModule,
    MatMenuModule,
    MatTooltipModule,
    AppearanceComponent,
    AvatarComponent,
    SnapshotSelectorComponent,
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

    .picture-button {
      margin-left: 2px;
    }
  `,
  template: `
    <mat-toolbar class="app-compact-toolbar">
      <button
        #sidebarTooltip="matTooltip"
        matIconButton
        type="button"
        (click)="onToggleSidebar(sidebarTooltip)"
        [matTooltip]="isSidebarOpen() ? closeSidebarLabel : openSidebarLabel"
        [attr.aria-label]="isSidebarOpen() ? closeSidebarLabel : openSidebarLabel"
        [attr.aria-expanded]="isSidebarOpen()"
      >
        <mat-icon aria-hidden="true">{{ isSidebarOpen() ? 'menu_open' : 'menu' }}</mat-icon>
      </button>

      <img src="/assets/img/logo-alt.png" alt="" aria-hidden="true" class="logo" />
      <span class="app-display-title">UBUMonitor<span class="title-suffix">Web</span></span>

      <span class="app-bar-spacer"></span>

      <div class="nav-actions">
        <button matButton type="button" (click)="onOpenSettings()">
          <mat-icon aria-hidden="true">settings</mat-icon>
          <span i18n="@@dashboard.settings">Settings</span>
        </button>

        <app-snapshot-selector
          [course]="course()"
          [requiresPassphrase]="user().requiresPassphrase"
        />

        <span class="app-bar-divider" aria-hidden="true"></span>

        <app-appearance-toggle />

        <button
          mat-icon-button
          type="button"
          class="picture-button"
          [matMenuTriggerFor]="userMenu"
          [attr.aria-label]="user().fullName"
        >
          <app-avatar [data]="user()" [size]="28" circle />
        </button>
      </div>

      <mat-menu #userMenu="matMenu" class="app-window-menu" [overlapTrigger]="false">
        <div class="menu-header">{{ user().firstName }}</div>
        <mat-divider />

        <button mat-menu-item (click)="onOpenProfile()">
          <mat-icon aria-hidden="true">person_outline</mat-icon>
          <span i18n="@@dashboard.profile">Profile</span>
        </button>
        <button mat-menu-item (click)="onChangeCourse()">
          <mat-icon aria-hidden="true">swap_horiz</mat-icon>
          <span i18n="@@dashboard.changeCourse">Change course</span>
        </button>
        <button mat-menu-item (click)="onLogout()">
          <mat-icon aria-hidden="true">logout</mat-icon>
          <span i18n="@@common.logout">Logout</span>
        </button>
      </mat-menu>
    </mat-toolbar>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NavbarComponent {
  private readonly dialog = inject(MatDialog);

  /** Authenticated user. */
  readonly user = input.required<User>();

  /** Selected course containing available snapshots. */
  readonly course = input.required<Course>();

  /** Whether the navigation sidebar is currently open. */
  readonly isSidebarOpen = input(false, { alias: 'sidebarOpen' });

  /** Course change event. */
  readonly changeCourse = output<void>();

  /** Logout event. */
  readonly logout = output<void>();

  /** Sidebar toggle event. */
  readonly toggleSidebar = output<void>();

  /** Open user settings event. */
  readonly openSettings = output<void>();

  protected readonly openSidebarLabel = $localize`:@@dashboard.openSidebar:Open sidebar`;
  protected readonly closeSidebarLabel = $localize`:@@dashboard.closeSidebar:Close sidebar`;

  /** Emits sidebar toggle event and keeps the tooltip visible immediately after click. */
  protected onToggleSidebar(tooltip: MatTooltip): void {
    this.toggleSidebar.emit();
    queueMicrotask(() => tooltip.show(0));
  }

  /** Opens the authenticated user profile and Moodle site context modal. */
  protected onOpenProfile(): void {
    this.dialog.open(UserProfileDialogComponent, {
      width: '90vw',
      maxWidth: '580px',
      data: this.user(),
    });
  }

  /** Emits the open settings modal event. */
  protected onOpenSettings(): void {
    this.openSettings.emit();
  }

  /** Emits the course change navigation event. */
  protected onChangeCourse(): void {
    this.changeCourse.emit();
  }

  /** Emits the session logout event. */
  protected onLogout(): void {
    this.logout.emit();
  }
}
