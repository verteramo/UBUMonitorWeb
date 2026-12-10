/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Participant } from '@core/models/participant';
import { BadgeService } from '@core/services/badge.service';
import { AvatarComponent } from '@shared/components/avatar.component';
import { BadgeComponent } from '@shared/components/badge.component';
import { ModalWindowComponent } from '@shared/components/modal-window.component';
import { PictureComponent } from '@shared/components/picture.component';
import { SecondsPipe } from '@shared/pipes/seconds.pipe';

/**
 * Participant detail modal displaying platform activity, earned badges dock,
 * assigned roles/groups, and course enrollments.
 */
@Component({
  selector: 'app-participant-profile',
  imports: [
    ModalWindowComponent,
    MatIconModule,
    MatTooltipModule,
    SecondsPipe,
    AvatarComponent,
    BadgeComponent,
    PictureComponent,
  ],
  styles: `
    .header-activity {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 4px 12px;
      font-size: 12px;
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
      gap: 10px;
    }

    .meta-body {
      display: flex;
      align-items: center;
      min-height: 36px;
      padding: 6px 10px;
    }

    .empty-text {
      font-size: 12px;
      color: var(--mat-sys-on-surface-variant);
    }

    .list-scroll {
      height: 215px;
      overflow-y: auto;
      overflow-x: hidden;
    }

    .course-row {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 6px 10px;
      font-size: 12.5px;
      color: var(--mat-sys-on-surface);
      transition: background-color 120ms ease;

      &:not(:last-child) {
        border-bottom: 1px solid var(--mat-sys-outline-variant);
      }

      &:hover {
        background-color: var(--mat-sys-surface-container-low);
      }

      mat-icon {
        font-size: 15px;
        width: 15px;
        height: 15px;
        flex-shrink: 0;
        color: var(--mat-sys-on-surface-variant);
      }

      span {
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
    }

    .list-empty {
      display: flex;
      align-items: center;
      justify-content: center;
      height: 100%;
      font-size: 12.5px;
      color: var(--mat-sys-on-surface-variant);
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
        <app-avatar [data]="participant" [size]="66" />

        <div class="app-modal-profile-info">
          <div class="app-modal-title-group">
            <span class="title">{{ participant.fullName }}</span>
          </div>

          <div class="app-modal-meta-row">
            <span class="meta-item" i18n-matTooltip matTooltip="User ID">
              <mat-icon aria-hidden="true">tag</mat-icon>
              <span>{{ participant.id }}</span>
            </span>

            @if (participant.email) {
              <span class="meta-sep">·</span>
              <a [href]="'mailto:' + participant.email" class="app-modal-email-link">
                <mat-icon aria-hidden="true">mail</mat-icon>
                <span>{{ participant.email }}</span>
              </a>
            }
          </div>

          <div class="header-activity">
            <span class="activity-item" i18n-matTooltip matTooltip="First platform access">
              <mat-icon>event_available</mat-icon>
              <span class="activity-label" i18n>Joined:</span>
              <span class="activity-value">
                {{ (participant.firstAccessTs | seconds) || '-' }}
              </span>
            </span>

            <span class="activity-item" [matTooltip]="participant.lastAccessTs | seconds">
              <mat-icon>schedule</mat-icon>
              <span class="activity-label" i18n>Last seen:</span>
              <span class="activity-value">
                {{ participant.lastAccessTs | seconds: 'relative' }}
              </span>
            </span>

            <span class="activity-item" [matTooltip]="participant.lastCourseAccessTs | seconds">
              <mat-icon>school</mat-icon>
              <span class="activity-label" i18n>In course:</span>
              <span class="activity-value">
                {{ participant.lastCourseAccessTs | seconds: 'relative' }}
              </span>
            </span>
          </div>
        </div>

        @if (badges().length) {
          <div class="app-badge-dock">
            <div class="app-badge-dock-header">
              <span class="dock-title">
                <mat-icon aria-hidden="true">military_tech</mat-icon>
                <span i18n>Badges</span>
              </span>
              <span class="dock-count">{{ badges().length }}</span>
            </div>

            <div class="app-badge-carousel">
              @if (badges().length > maxVisibleBadges) {
                <button
                  type="button"
                  class="app-badge-carousel-nav"
                  [disabled]="!canPrevBadges()"
                  (click)="prevBadges()"
                  i18n-aria-label
                  aria-label="Previous badges"
                >
                  <mat-icon>chevron_left</mat-icon>
                </button>
              }

              <div class="app-badge-track">
                @for (badge of visibleBadges(); track badge.id) {
                  <a
                    class="app-badge-tile"
                    [href]="badge.url"
                    target="_blank"
                    rel="noopener noreferrer"
                    [attr.aria-label]="badge.name"
                  >
                    <app-picture
                      [src]="badge.picture"
                      [width]="26"
                      [height]="26"
                      [padding]="2"
                      fit="contain"
                      [tooltip]="badge.name"
                      icon="military_tech"
                    />
                  </a>
                }
              </div>

              @if (badges().length > maxVisibleBadges) {
                <button
                  type="button"
                  class="app-badge-carousel-nav"
                  [disabled]="!canNextBadges()"
                  (click)="nextBadges()"
                  i18n-aria-label
                  aria-label="Next badges"
                >
                  <mat-icon>chevron_right</mat-icon>
                </button>
              }
            </div>
          </div>
        }
      </div>

      <section class="two-col-grid">
        <div class="app-card app-modal-card">
          <div class="app-card-header">
            <span i18n>Roles</span>
            <app-badge [value]="participant.roles.length" accent [width]="32" [fontSize]="11" />
          </div>

          <div class="meta-body">
            @if (participant.roles.length) {
              <div class="app-chip-list">
                @for (role of participant.roles; track $index) {
                  <span class="app-chip">{{ role }}</span>
                }
              </div>
            } @else {
              <span class="empty-text" i18n>No roles assigned</span>
            }
          </div>
        </div>

        <div class="app-card app-modal-card">
          <div class="app-card-header">
            <span i18n>Groups</span>
            <app-badge [value]="participant.groups.length" accent [width]="32" [fontSize]="11" />
          </div>

          <div class="meta-body">
            @if (participant.groups.length) {
              <div class="app-chip-list">
                @for (group of participant.groups; track $index) {
                  <span class="app-chip">{{ group }}</span>
                }
              </div>
            } @else {
              <span class="empty-text" i18n>No groups assigned</span>
            }
          </div>
        </div>
      </section>

      <section class="app-card app-modal-card">
        <div class="app-card-header">
          <span i18n>Enrollments</span>
          <app-badge [value]="participant.courses.length" accent [width]="32" [fontSize]="11" />
        </div>

        <div class="list-scroll">
          @for (course of participant.courses; track $index) {
            <div class="course-row">
              <mat-icon>book</mat-icon>
              <span [matTooltip]="course">{{ course }}</span>
            </div>
          } @empty {
            <div class="list-empty" i18n>No enrollments</div>
          }
        </div>
      </section>
    </app-modal-window>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ParticipantProfileComponent {
  private readonly badgeService = inject(BadgeService);

  /** Maximum number of badges displayed simultaneously in the header carousel. */
  readonly maxVisibleBadges = 4;

  /** Participant data injected from the Material dialog trigger. */
  readonly participant = inject<Participant>(MAT_DIALOG_DATA);

  /** Cached badges awarded to this participant. */
  readonly badges = toSignal(this.badgeService.getUserBadges(this.participant.id), {
    initialValue: [],
  });

  /** Current starting index of the header badge carousel. */
  readonly badgeOffset = signal(0);

  /** Slice of badges currently visible in the header carousel. */
  readonly visibleBadges = computed(() =>
    this.badges().slice(this.badgeOffset(), this.badgeOffset() + this.maxVisibleBadges),
  );

  /** Whether the badge carousel can scroll backward. */
  readonly canPrevBadges = computed(() => this.badgeOffset() > 0);

  /** Whether the badge carousel can scroll forward. */
  readonly canNextBadges = computed(
    () => this.badgeOffset() + this.maxVisibleBadges < this.badges().length,
  );

  /** Scrolls the badge carousel one position backward. */
  prevBadges(): void {
    this.badgeOffset.update((offset) => Math.max(0, offset - 1));
  }

  /** Scrolls the badge carousel one position forward. */
  nextBadges(): void {
    const maxOffset = Math.max(0, this.badges().length - this.maxVisibleBadges);
    this.badgeOffset.update((offset) => Math.min(maxOffset, offset + 1));
  }
}
