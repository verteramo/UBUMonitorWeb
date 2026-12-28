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
import { Participant } from '@core/models/participant';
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
import { SecondsPipe } from '@shared/pipes/seconds.pipe';
import { TitleCaseNamePipe } from '@shared/pipes/title-case-name.pipe';

/**
 * Participant detail modal displaying platform activity, assigned roles/groups,
 * course enrollments, and awarded badges in single-row horizontal carousels.
 */
@Component({
  selector: 'app-participant-profile-dialog',
  imports: [
    ModalWindowComponent,
    SectionCardComponent,
    CounterBadgeComponent,
    HorizontalCarouselComponent,
    CarouselControlsComponent,
    MatIconModule,
    MatTooltipModule,
    SecondsPipe,
    AvatarComponent,
    PictureComponent,
    TitleCaseNamePipe,
  ],
  styles: `
    .header-activity {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 4px 12px;
      font-size: 11.5px;
      opacity: 0.9;
    }

    .activity-item {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      white-space: nowrap;

      mat-icon {
        font-size: 14px;
        width: 14px;
        height: 14px;
        flex-shrink: 0;
      }

      .activity-label {
        opacity: 0.8;
      }

      .activity-value {
        font-weight: 600;
      }
    }

    .two-col-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: var(--app-panel-gap, 6px);
    }

    .list-scroll {
      height: 185px;
      overflow-y: auto;
      overflow-x: hidden;
    }

    .course-row {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 4px 8px;
      font-size: 12px;
      color: var(--mat-sys-on-surface);
      transition: background-color 120ms ease;

      &:not(:last-child) {
        border-bottom: 1px solid var(--mat-sys-outline-variant);
      }

      &:hover {
        background-color: var(--mat-sys-surface-container-low);
      }

      mat-icon {
        font-size: 14px;
        width: 14px;
        height: 14px;
        flex-shrink: 0;
        color: var(--mat-sys-on-surface-variant);
      }

      span {
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
    }

    @media (max-width: 680px) {
      .two-col-grid {
        grid-template-columns: 1fr;
      }
    }
  `,
  template: `
    <app-modal-window>
      <div modalHeader class="app-modal-profile-header">
        <app-avatar [data]="participant" [size]="62" />

        <div class="app-modal-profile-info">
          <div class="app-modal-title-group">
            <span class="title">{{ participant.fullName | titleCaseName}}</span>
          </div>

          <div class="app-modal-meta-row">
            <span class="meta-item">
              <mat-icon aria-hidden="true">tag</mat-icon>
              <span>{{ participant.id }}</span>
            </span>

            @if (participant.email) {
              <a [href]="'mailto:' + participant.email" class="app-modal-email-link">
                <mat-icon aria-hidden="true">mail</mat-icon>
                <span>{{ participant.email }}</span>
              </a>
            }
          </div>

          <div class="header-activity">
            <span
              class="activity-item"
              [matTooltip]="participant.firstAccessTs | seconds: 'relative'"
            >
              <mat-icon aria-hidden="true">event_available</mat-icon>
              <span class="activity-label" i18n="@@dashboard.joined">Joined:</span>
              <span class="activity-value">
                {{ (participant.firstAccessTs | seconds) || '-' }}
              </span>
            </span>

            <span class="activity-item" [matTooltip]="participant.lastAccessTs | seconds">
              <mat-icon aria-hidden="true">schedule</mat-icon>
              <span class="activity-label" i18n="@@dashboard.lastSeen">Last seen:</span>
              <span class="activity-value">
                {{ participant.lastAccessTs | seconds: 'relative' }}
              </span>
            </span>

            <span class="activity-item" [matTooltip]="participant.lastCourseAccessTs | seconds">
              <mat-icon aria-hidden="true">school</mat-icon>
              <span class="activity-label" i18n="@@dashboard.inCourse">In course:</span>
              <span class="activity-value">
                {{ participant.lastCourseAccessTs | seconds: 'relative' }}
              </span>
            </span>
          </div>
        </div>
      </div>

      <div class="app-modal-islands">
        <section class="two-col-grid">
          <app-section-card
            i18n-heading="@@common.roles"
            heading="Roles"
            [empty]="!participant.roles.length"
            i18n-emptyMessage="@@dashboard.noRolesAssigned"
            emptyMessage="No roles assigned"
            minBodyHeight="34px"
          >
            <ng-container cardActions>
              <app-carousel-controls
                [carousel]="rolesCarousel"
                i18n-prevLabel="@@dashboard.previousRoles"
                prevLabel="Previous roles"
                i18n-nextLabel="@@dashboard.nextRoles"
                nextLabel="Next roles"
              />
              <app-counter-badge
                [value]="participant.roles.length"
                accent
                [width]="30"
                [fontSize]="11"
              />
            </ng-container>

            <app-horizontal-carousel #rolesCarousel [gap]="4" minHeight="34px">
              @for (role of participant.roles; track $index) {
                <span class="app-chip">{{ role }}</span>
              }
            </app-horizontal-carousel>
          </app-section-card>

          <app-section-card
            i18n-heading="@@common.groups"
            heading="Groups"
            [empty]="!participant.groups.length"
            i18n-emptyMessage="@@dashboard.noGroupsAssigned"
            emptyMessage="No groups assigned"
            minBodyHeight="34px"
          >
            <ng-container cardActions>
              <app-carousel-controls
                [carousel]="groupsCarousel"
                i18n-prevLabel="@@dashboard.previousGroups"
                prevLabel="Previous groups"
                i18n-nextLabel="@@dashboard.nextGroups"
                nextLabel="Next groups"
              />
              <app-counter-badge
                [value]="participant.groups.length"
                accent
                [width]="30"
                [fontSize]="11"
              />
            </ng-container>

            <app-horizontal-carousel #groupsCarousel [gap]="4" minHeight="34px">
              @for (group of participant.groups; track $index) {
                <span class="app-chip">{{ group }}</span>
              }
            </app-horizontal-carousel>
          </app-section-card>
        </section>

        <app-section-card
          i18n-heading="@@dashboard.enrollments"
          heading="Enrollments"
          [empty]="!participant.courses.length"
          i18n-emptyMessage="@@dashboard.noEnrollments"
          emptyMessage="No enrollments"
          [centerEmpty]="true"
          minBodyHeight="185px"
        >
          <app-counter-badge
            cardActions
            [value]="participant.courses.length"
            accent
            [width]="30"
            [fontSize]="11"
          />

          <div class="list-scroll">
            @for (course of participant.courses; track $index) {
              <div class="course-row">
                <mat-icon aria-hidden="true">book</mat-icon>
                <span>{{ course }}</span>
              </div>
            }
          </div>
        </app-section-card>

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
export class ParticipantProfileDialogComponent {
  private readonly badgeService = inject(BadgeService);

  /** Participant data injected from the Material dialog trigger. */
  readonly participant = inject<Participant>(MAT_DIALOG_DATA);

  /** Cached badges awarded to this participant. */
  readonly badges = toSignal(this.badgeService.getUserBadges(this.participant.id), {
    initialValue: [],
  });
}
