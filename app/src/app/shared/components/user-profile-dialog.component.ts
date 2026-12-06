/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { User } from '@core/models/user';
import { BadgeService } from '@core/services/badge.service';
import { AvatarComponent } from '@shared/components/avatar.component';
import { BadgeComponent } from '@shared/components/badge.component';
import { ModalWindowComponent } from '@shared/components/modal-window.component';
import { PictureComponent } from '@shared/components/picture.component';

/**
 * Modal displaying active Moodle site context, authenticated user account details,
 * and awarded badges in a vertical sidebar.
 */
@Component({
  selector: 'app-user-profile-dialog',
  imports: [
    ModalWindowComponent,
    MatIconModule,
    MatTooltipModule,
    AvatarComponent,
    BadgeComponent,
    PictureComponent,
  ],
  template: `
    <app-modal-window>
      <div modalHeader class="app-modal-profile-header">
        <app-avatar [data]="user" [size]="66" />

        <div class="app-modal-profile-info">
          <div class="app-modal-title-group">
            <span class="title">{{ user.fullName }}</span>
            @if (user.isAdmin) {
              <app-badge value="Admin" accent [fontSize]="11" />
            }
          </div>

          <div class="app-modal-meta-row">
            <span class="meta-item" i18n-matTooltip matTooltip="User ID">
              <mat-icon aria-hidden="true">tag</mat-icon>
              <span>{{ user.id }}</span>
            </span>

            <span class="meta-item" i18n-matTooltip matTooltip="Username">
              <mat-icon aria-hidden="true">alternate_email</mat-icon>
              <span>{{ user.username }}</span>
            </span>
          </div>

          @if (user.email) {
            <a [href]="'mailto:' + user.email" class="app-modal-email-link">
              <mat-icon aria-hidden="true">mail</mat-icon>
              <span>{{ user.email }}</span>
            </a>
          }
        </div>
      </div>

      <div class="app-modal-split-body">
        <div class="app-modal-main-column">
          <section class="app-card app-modal-card">
            <div class="app-card-header">
              <span i18n>Moodle Site</span>
            </div>

            <div class="app-kv-list">
              <div class="app-kv-row">
                <span class="app-kv-key">
                  <mat-icon aria-hidden="true">school</mat-icon>
                  <span i18n>Site name</span>
                </span>
                <span class="app-kv-value" [matTooltip]="user.siteName">{{ user.siteName }}</span>
              </div>

              <div class="app-kv-row">
                <span class="app-kv-key">
                  <mat-icon aria-hidden="true">link</mat-icon>
                  <span i18n>URL</span>
                </span>
                <a
                  class="app-kv-value app-external-link"
                  [href]="user.siteUrl"
                  target="_blank"
                  rel="noopener noreferrer"
                  [matTooltip]="user.siteUrl"
                >
                  <span>{{ user.siteUrl }}</span>
                  <mat-icon aria-hidden="true">open_in_new</mat-icon>
                </a>
              </div>

              <div class="app-kv-row">
                <span class="app-kv-key">
                  <mat-icon aria-hidden="true">new_releases</mat-icon>
                  <span i18n>Release</span>
                </span>
                <span class="app-kv-value">{{ user.siteRelease || '-' }}</span>
              </div>

              <div class="app-kv-row">
                <span class="app-kv-key">
                  <mat-icon aria-hidden="true">pin</mat-icon>
                  <span i18n>Version</span>
                </span>
                <span class="app-kv-value">{{ user.siteVersion || '-' }}</span>
              </div>

              <div class="app-kv-row">
                <span class="app-kv-key">
                  <mat-icon aria-hidden="true">public</mat-icon>
                  <span i18n>Server timezone</span>
                </span>
                <span class="app-kv-value">{{ user.siteTimezone }}</span>
              </div>
            </div>
          </section>

          <section class="app-card app-modal-card">
            <div class="app-card-header">
              <span i18n>Account</span>
            </div>

            <div class="app-kv-list">
              <div class="app-kv-row">
                <span class="app-kv-key">
                  <mat-icon aria-hidden="true">badge</mat-icon>
                  <span i18n>First name</span>
                </span>
                <span class="app-kv-value">{{ user.firstName }}</span>
              </div>

              <div class="app-kv-row">
                <span class="app-kv-key">
                  <mat-icon aria-hidden="true">badge</mat-icon>
                  <span i18n>Last name</span>
                </span>
                <span class="app-kv-value">{{ user.lastName }}</span>
              </div>

              <div class="app-kv-row">
                <span class="app-kv-key">
                  <mat-icon aria-hidden="true">translate</mat-icon>
                  <span i18n>Language</span>
                </span>
                <span class="app-kv-value">{{ user.language }}</span>
              </div>

              <div class="app-kv-row">
                <span class="app-kv-key">
                  <mat-icon aria-hidden="true">schedule</mat-icon>
                  <span i18n>Timezone</span>
                </span>
                <span class="app-kv-value">{{ user.timezone }}</span>
              </div>
            </div>
          </section>
        </div>

        @if (badges().length) {
          <aside class="app-card app-modal-card app-badge-sidebar">
            <div class="app-card-header">
              <span i18n>Badges</span>
              <app-badge [value]="badges().length" [fontSize]="11" />
            </div>

            <div class="app-badge-vertical-list">
              @for (badge of badges(); track badge.id) {
                <a
                  class="app-badge-tile"
                  [href]="badge.url"
                  target="_blank"
                  rel="noopener noreferrer"
                  [attr.aria-label]="badge.name"
                >
                  <app-picture
                    [src]="badge.picture"
                    [width]="34"
                    [height]="34"
                    [padding]="3"
                    fit="contain"
                    [tooltip]="badge.name"
                    icon="military_tech"
                  />
                </a>
              }
            </div>
          </aside>
        }
      </div>
    </app-modal-window>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UserProfileDialogComponent {
  private readonly badgeService = inject(BadgeService);

  /** Authenticated user injected from the dialog trigger. */
  readonly user = inject<User>(MAT_DIALOG_DATA);

  /** Cached badges awarded to the authenticated user. */
  readonly badges = toSignal(this.badgeService.getUserBadges(this.user.id), {
    initialValue: [],
  });
}
