/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { User } from '@core/models/user';
import { BadgeService } from '@core/services/badge.service';
import { AvatarComponent } from '@shared/components/avatar.component';
import { CounterBadgeComponent } from '@shared/components/counter-badge.component';
import {
  CarouselControlsComponent,
  HorizontalCarouselComponent,
} from '@shared/components/horizontal-carousel.component';
import { PictureComponent } from '@shared/components/picture.component';
import { SectionCardComponent } from '@shared/components/section-card.component';
import { ModalWindowComponent } from '@shared/dialogs/modal-window.component';
import { TitleCaseNamePipe } from '@shared/pipes/title-case-name.pipe';

/**
 * Modal displaying active Moodle site context, authenticated user account details,
 * and awarded badges in a single-row horizontal carousel.
 */
@Component({
  selector: 'app-user-profile-dialog',
  imports: [
    ModalWindowComponent,
    SectionCardComponent,
    HorizontalCarouselComponent,
    CarouselControlsComponent,
    MatIconModule,
    AvatarComponent,
    CounterBadgeComponent,
    PictureComponent,
    TitleCaseNamePipe,
  ],
  template: `
    <app-modal-window>
      <div modalHeader class="app-modal-profile-header">
        <app-avatar [data]="user" [size]="62" />

        <div class="app-modal-profile-info">
          <div class="app-modal-title-group">
            <span class="title">{{ user.fullName | titleCaseName}}</span>
            @if (user.isAdmin) {
              <app-counter-badge value="Admin" accent [fontSize]="11" />
            }
          </div>

          <div class="app-modal-meta-row">
            <span class="meta-item">
              <mat-icon aria-hidden="true">tag</mat-icon>
              <span>{{ user.id }}</span>
            </span>

            @if (hasDistinctUsername) {
              <span class="meta-item">
                <mat-icon aria-hidden="true">alternate_email</mat-icon>
                <span>{{ user.username }}</span>
              </span>
            }
          </div>

          @if (user.email) {
            <a [href]="'mailto:' + user.email" class="app-modal-email-link">
              <mat-icon aria-hidden="true">mail</mat-icon>
              <span>{{ user.email }}</span>
            </a>
          }
        </div>
      </div>

      <div class="app-modal-islands">
        <div class="app-modal-kv-grid">
          <app-section-card i18n-heading="@@shared.moodleSite" heading="Moodle Site" [subgrid]="true">
            <div class="app-kv-list app-modal-subgrid">
              <div class="app-kv-row app-modal-subgrid">
                <span class="app-kv-key">
                  <mat-icon aria-hidden="true">account_balance</mat-icon>
                  <span i18n="@@shared.institution">Institution</span>
                </span>
                <a
                  class="app-kv-value app-external-link"
                  [href]="user.siteUrl"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <span>{{ user.siteName }}</span>
                  <mat-icon aria-hidden="true">open_in_new</mat-icon>
                </a>
              </div>

              <div class="app-kv-row app-modal-subgrid">
                <span class="app-kv-key">
                  <mat-icon aria-hidden="true">new_releases</mat-icon>
                  <span i18n="@@shared.release">Release</span>
                </span>
                <span class="app-kv-value">{{ user.siteRelease || '-' }}</span>
              </div>

              <div class="app-kv-row app-modal-subgrid">
                <span class="app-kv-key">
                  <mat-icon aria-hidden="true">pin</mat-icon>
                  <span i18n="@@shared.version">Version</span>
                </span>
                <span class="app-kv-value">{{ user.siteVersion || '-' }}</span>
              </div>

              <div class="app-kv-row app-modal-subgrid">
                <span class="app-kv-key">
                  <mat-icon aria-hidden="true">public</mat-icon>
                  <span i18n="@@common.timezone">Timezone</span>
                </span>
                <span class="app-kv-value">{{ user.siteTimezone }}</span>
              </div>
            </div>
          </app-section-card>

          <app-section-card i18n-heading="@@shared.account" heading="Account" [subgrid]="true">
            <div class="app-kv-list app-modal-subgrid">
              <div class="app-kv-row app-modal-subgrid">
                <span class="app-kv-key">
                  <mat-icon aria-hidden="true">badge</mat-icon>
                  <span i18n="@@shared.firstName">First name</span>
                </span>
                <span class="app-kv-value">{{ user.firstName | titleCaseName}}</span>
              </div>

              <div class="app-kv-row app-modal-subgrid">
                <span class="app-kv-key">
                  <mat-icon aria-hidden="true">badge</mat-icon>
                  <span i18n="@@shared.lastName">Last name</span>
                </span>
                <span class="app-kv-value">{{ user.lastName | titleCaseName}}</span>
              </div>

              <div class="app-kv-row app-modal-subgrid">
                <span class="app-kv-key">
                  <mat-icon aria-hidden="true">translate</mat-icon>
                  <span i18n="@@common.language">Language</span>
                </span>
                <span class="app-kv-value">{{ user.language }}</span>
              </div>

              <div class="app-kv-row app-modal-subgrid">
                <span class="app-kv-key">
                  <mat-icon aria-hidden="true">schedule</mat-icon>
                  <span i18n="@@common.timezone">Timezone</span>
                </span>
                <span class="app-kv-value">{{ user.timezone }}</span>
              </div>
            </div>
          </app-section-card>
        </div>

        <app-section-card
          class="app-badge-carousel-card"
          i18n-heading="@@common.badges"
          heading="Badges"
          [empty]="!badges().length"
          i18n-emptyMessage="@@common.noBadgesAvailable"
          emptyMessage="No badges available"
          minBodyHeight="46px"
        >
          <ng-container cardActions>
            <app-carousel-controls
              [carousel]="badgesCarousel"
              i18n-prevLabel="@@common.previousBadges"
              prevLabel="Previous badges"
              i18n-nextLabel="@@common.nextBadges"
              nextLabel="Next badges"
            />
            <app-counter-badge [value]="badges().length" accent [width]="30" [fontSize]="11" />
          </ng-container>

          <app-horizontal-carousel #badgesCarousel [gap]="6" padding="6px 8px" minHeight="46px">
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
                  [width]="32"
                  [height]="32"
                  [padding]="2"
                  fit="contain"
                  [tooltip]="badge.name"
                  icon="military_tech"
                />
              </a>
            }
          </app-horizontal-carousel>
        </app-section-card>
      </div>
    </app-modal-window>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UserProfileDialogComponent {
  private readonly badgeService = inject(BadgeService);

  /** Authenticated user injected from the dialog trigger. */
  readonly user = inject<User>(MAT_DIALOG_DATA);

  /** Whether the Moodle username differs from the user's email address. */
  protected readonly hasDistinctUsername =
    Boolean(this.user.username) &&
    this.user.username.trim().toLowerCase() !== (this.user.email ?? '').trim().toLowerCase();

  /** Cached badges awarded to the authenticated user. */
  readonly badges = toSignal(this.badgeService.getUserBadges(this.user.id), {
    initialValue: [],
  });
}
