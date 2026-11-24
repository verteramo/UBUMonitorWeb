/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDividerModule } from '@angular/material/divider';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatTooltip, MatTooltipModule } from '@angular/material/tooltip';
import { User } from '@core/models/user';
import { AvatarComponent } from '@shared/components/avatar.component';
import { StylingComponent } from '@shared/components/styling.component';

/**
 * Dashboard navigation bar component built with a standard Angular Material toolbar.
 */
@Component({
  selector: 'app-navbar',
  imports: [
    MatToolbarModule,
    MatButtonModule,
    MatDividerModule,
    MatIconModule,
    MatMenuModule,
    MatTooltipModule,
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

      <img src="logo-alt.png" alt="" aria-hidden="true" class="logo" />
      <span class="app-display-title">UBUMonitor<span class="title-suffix">Web</span></span>

      <span class="app-bar-spacer"></span>

      <div class="nav-actions">
        <button matButton type="button" (click)="onSave()" i18n>
          <mat-icon aria-hidden="true">save</mat-icon> Save
        </button>

        <button matButton type="button" (click)="onOpenPreferences()" i18n>
          <mat-icon aria-hidden="true">tune</mat-icon> Preferences
        </button>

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
        <div class="menu-header">{{ user().fullName }}</div>
        <mat-divider />

        <button mat-menu-item (click)="onChangeCourse()">
          <mat-icon aria-hidden="true">swap_horiz</mat-icon>
          <span i18n>Change course</span>
        </button>
        <button mat-menu-item (click)="onLogout()">
          <mat-icon aria-hidden="true">logout</mat-icon>
          <span i18n>Logout</span>
        </button>
      </mat-menu>
    </mat-toolbar>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NavbarComponent {
  /** Authenticated user. */
  readonly user = input.required<User>();

  /** Whether the navigation sidebar is currently open. */
  readonly isSidebarOpen = input(false, { alias: 'sidebarOpen' });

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

  /**
   * Emits the save state event.
   */
  protected onSave(): void {
    this.save.emit();
  }

  /**
   * Emits the open preferences event.
   */
  protected onOpenPreferences(): void {
    this.openPreferences.emit();
  }

  /**
   * Emits the change course event.
   */
  protected onChangeCourse(): void {
    this.changeCourse.emit();
  }

  /**
   * Emits the logout event.
   */
  protected onLogout(): void {
    this.logout.emit();
  }
}
