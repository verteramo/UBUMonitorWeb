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
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatTooltip, MatTooltipModule } from '@angular/material/tooltip';
import { Course } from '@core/models/course';
import { User } from '@core/models/user';
import { AppearanceComponent } from '@shared/components/appearance.component';
import { AvatarComponent } from '@shared/components/avatar.component';
import { UserProfileDialogComponent } from '@shared/components/user-profile-dialog.component';
import { SecondsPipe } from '@shared/pipes/seconds.pipe';

/**
 * Dashboard navigation bar component built with a standard Angular Material toolbar.
 */
@Component({
  selector: 'app-navbar',
  imports: [
    SecondsPipe,
    MatToolbarModule,
    MatButtonModule,
    MatDialogModule,
    MatDividerModule,
    MatIconModule,
    MatMenuModule,
    MatProgressSpinnerModule,
    MatTooltipModule,
    AppearanceComponent,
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

    .snapshot-trigger {
      width: 185px;
      justify-content: flex-start;

      ::ng-deep .mdc-button__label {
        flex: 1 1 auto;
        min-width: 0;
        text-align: left;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      mat-icon {
        margin: 0 !important;
        font-size: 18px;
        width: 18px;
        height: 18px;
        line-height: 18px;
        flex-shrink: 0;
      }

      .leading-icon {
        margin-right: 6px !important;
      }

      .dropdown-icon {
        margin-left: 4px !important;
        margin-right: -4px !important;
      }

      .is-loading {
        opacity: 0;
      }
    }

    .source-option-content {
      display: inline-flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      width: 100%;
      min-width: 0;

      .source-option-text {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .source-option-meta {
        display: flex;
        flex-direction: column;
        min-width: 0;
        line-height: 1.25;
      }

      .source-option-date {
        font-size: 11px;
        color: var(--mat-sys-on-surface-variant);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .source-check-icon {
        margin: 0 0 0 auto;
        font-size: 18px;
        width: 18px;
        height: 18px;
        line-height: 18px;
        color: var(--mat-sys-primary);
        flex-shrink: 0;
      }
    }

    .snapshot-menu-row {
      display: flex;
      align-items: center;
      width: 100%;
      min-width: 0;
      padding-right: 4px;

      .snapshot-select-item {
        flex: 1 1 auto;
        min-width: 0;
        padding-top: 6px;
        padding-bottom: 6px;
        min-height: 44px;
      }

      .snapshot-action-btn {
        width: 28px;
        height: 28px;
        padding: 0;
        flex-shrink: 0;
        color: var(--mat-sys-on-surface-variant);

        mat-icon {
          font-size: 18px;
          width: 18px;
          height: 18px;
          line-height: 18px;
          margin: 0;
        }

        ::ng-deep .mat-mdc-button-touch-target {
          width: 28px;
          height: 28px;
        }
      }

      .rename-snapshot-btn:hover {
        color: var(--mat-sys-primary);
      }

      .delete-snapshot-btn:hover {
        color: var(--mat-sys-error);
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
        <button matButton type="button" (click)="onOpenSettings()" i18n>
          <mat-icon aria-hidden="true">settings</mat-icon> Settings
        </button>

        <button
          matButton
          type="button"
          class="snapshot-trigger"
          [disabled]="isSaving()"
          [matMenuTriggerFor]="snapshotMenu"
        >
          <mat-icon class="leading-icon" [class.is-loading]="isSaving()" aria-hidden="true">
            {{ activeSnapshot() ? 'history' : 'cloud_done' }}
          </mat-icon>
          <span [class.is-loading]="isSaving()">
            {{ activeSnapshot() ?? liveLabel }}
          </span>
          <mat-icon
            iconPositionEnd
            class="dropdown-icon"
            [class.is-loading]="isSaving()"
            aria-hidden="true"
          >
            arrow_drop_down
          </mat-icon>
          @if (isSaving()) {
            <mat-progress-spinner class="btn-spinner" diameter="16" mode="indeterminate" />
          }
        </button>

        <mat-menu
          #snapshotMenu="matMenu"
          class="app-window-menu snapshot-menu-panel"
          xPosition="before"
          [overlapTrigger]="false"
        >
          <div class="menu-header" i18n>Source</div>
          <mat-divider />

          <button mat-menu-item (click)="onSelectSnapshot(null)">
            <mat-icon aria-hidden="true">cloud_done</mat-icon>
            <span class="source-option-content">
              <span class="source-option-text" i18n>Live (Moodle)</span>
              @if (activeSnapshot() === null) {
                <mat-icon class="source-check-icon" aria-hidden="true">check</mat-icon>
              }
            </span>
          </button>

          @if (course().snapshots.length > 0) {
            <mat-divider />
            @for (snapshot of course().snapshots; track snapshot.name) {
              <div class="snapshot-menu-row">
                <button
                  mat-menu-item
                  class="snapshot-select-item"
                  [matTooltip]="snapshot.name"
                  matTooltipPosition="before"
                  (click)="onSelectSnapshot(snapshot.name)"
                >
                  <mat-icon aria-hidden="true">history</mat-icon>
                  <span class="source-option-content">
                    <span class="source-option-meta">
                      <span class="source-option-text">{{ snapshot.name }}</span>
                      <span class="source-option-date">
                        {{ snapshot.timestamp | seconds }}
                      </span>
                    </span>
                    @if (activeSnapshot() === snapshot.name) {
                      <mat-icon class="source-check-icon" aria-hidden="true">check</mat-icon>
                    }
                  </span>
                </button>
                <button
                  matIconButton
                  type="button"
                  class="snapshot-action-btn rename-snapshot-btn"
                  i18n-matTooltip
                  matTooltip="Rename snapshot"
                  i18n-aria-label
                  aria-label="Rename snapshot"
                  (click)="onRenameSnapshot(snapshot.name, $event)"
                >
                  <mat-icon aria-hidden="true">edit</mat-icon>
                </button>
                <button
                  matIconButton
                  type="button"
                  class="snapshot-action-btn delete-snapshot-btn"
                  i18n-matTooltip
                  matTooltip="Delete snapshot"
                  i18n-aria-label
                  aria-label="Delete snapshot"
                  (click)="onDeleteSnapshot(snapshot.name, $event)"
                >
                  <mat-icon aria-hidden="true">delete_outline</mat-icon>
                </button>
              </div>
            }
          }

          <mat-divider />

          <button mat-menu-item [disabled]="isSaving()" (click)="onSave()">
            <mat-icon aria-hidden="true">save</mat-icon>
            <span i18n>Save current state</span>
          </button>
        </mat-menu>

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
          <span i18n>Profile</span>
        </button>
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
  private readonly dialog = inject(MatDialog);

  /** Authenticated user. */
  readonly user = input.required<User>();

  /** Selected course containing available snapshots. */
  readonly course = input.required<Course>();

  /** Whether the navigation sidebar is currently open. */
  readonly isSidebarOpen = input(false, { alias: 'sidebarOpen' });

  /** Whether a snapshot save request is currently in progress. */
  readonly isSaving = input(false);

  /** Active snapshot name, or `null` when viewing live Moodle data. */
  readonly activeSnapshot = input<string | null>(null);

  /** Course change event. */
  readonly changeCourse = output<void>();

  /** Logout event. */
  readonly logout = output<void>();

  /** Sidebar toggle event. */
  readonly toggleSidebar = output<void>();

  /** Open user settings event. */
  readonly openSettings = output<void>();

  /** Save current state event. */
  readonly save = output<void>();

  /** Snapshot selection event (`null` for live Moodle data). */
  readonly selectSnapshot = output<string | null>();

  /** Snapshot rename event emitting the current snapshot name. */
  readonly renameSnapshot = output<string>();

  /** Snapshot deletion event emitting the target name. */
  readonly deleteSnapshot = output<string>();

  protected readonly openSidebarLabel = $localize`Open sidebar`;
  protected readonly closeSidebarLabel = $localize`Close sidebar`;
  protected readonly liveLabel = $localize`Live (Moodle)`;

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

  /** Emits the save state action event. */
  protected onSave(): void {
    this.save.emit();
  }

  /** Emits the selected snapshot name (`null` for live Moodle data). */
  protected onSelectSnapshot(name: string | null): void {
    if (name === this.activeSnapshot()) return;
    this.selectSnapshot.emit(name);
  }

  /** Stops menu selection and emits the snapshot rename event. */
  protected onRenameSnapshot(name: string, event: Event): void {
    event.stopPropagation();
    this.renameSnapshot.emit(name);
  }

  /** Stops menu selection and emits the snapshot deletion event. */
  protected onDeleteSnapshot(name: string, event: Event): void {
    event.stopPropagation();
    this.deleteSnapshot.emit(name);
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
