/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Participant } from '@core/models/participant';
import { BadgeService } from '@core/services/badge.service';
import { AvatarComponent } from '@shared/components/avatar.component';
import { CounterBadgeComponent } from '@shared/components/counter-badge.component';
import { ModalWindowComponent } from '@shared/components/modal-window.component';
import { PictureComponent } from '@shared/components/picture.component';
import { SecondsPipe } from '@shared/pipes/seconds.pipe';

/**
 * Participant detail modal displaying platform activity, assigned roles/groups,
 * course enrollments, and awarded badges in a single-row horizontal carousel.
 */
@Component({
  selector: 'app-participant-profile-dialog',
  imports: [
    ModalWindowComponent,
    MatButtonModule,
    MatIconModule,
    MatTooltipModule,
    SecondsPipe,
    AvatarComponent,
    CounterBadgeComponent,
    PictureComponent,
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

    .meta-body {
      display: flex;
      align-items: center;
      min-height: 30px;
      padding: 4px 8px;
    }

    .empty-text {
      font-size: 12px;
      color: var(--mat-sys-on-surface-variant);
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

    .list-empty {
      display: flex;
      align-items: center;
      justify-content: center;
      height: 100%;
      font-size: 12px;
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
        <app-avatar [data]="participant" [size]="62" />

        <div class="app-modal-profile-info">
          <div class="app-modal-title-group">
            <span class="title">{{ participant.fullName }}</span>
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
            <span class="activity-item" [matTooltip]="participant.firstAccessTs | seconds: 'relative'">
              <mat-icon aria-hidden="true">event_available</mat-icon>
              <span class="activity-label" i18n>Joined:</span>
              <span class="activity-value">
                {{ (participant.firstAccessTs | seconds) || '-' }}
              </span>
            </span>

            <span class="activity-item" [matTooltip]="participant.lastAccessTs | seconds">
              <mat-icon aria-hidden="true">schedule</mat-icon>
              <span class="activity-label" i18n>Last seen:</span>
              <span class="activity-value">
                {{ participant.lastAccessTs | seconds: 'relative' }}
              </span>
            </span>

            <span class="activity-item" [matTooltip]="participant.lastCourseAccessTs | seconds">
              <mat-icon aria-hidden="true">school</mat-icon>
              <span class="activity-label" i18n>In course:</span>
              <span class="activity-value">
                {{ participant.lastCourseAccessTs | seconds: 'relative' }}
              </span>
            </span>
          </div>
        </div>
      </div>

      <div class="app-modal-islands">
        <section class="two-col-grid">
          <div class="app-card app-modal-card">
            <div class="app-card-header">
              <span i18n>Roles</span>
              <app-counter-badge
                [value]="participant.roles.length"
                accent
                [width]="30"
                [fontSize]="11"
              />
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
              <app-counter-badge
                [value]="participant.groups.length"
                accent
                [width]="30"
                [fontSize]="11"
              />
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
            <app-counter-badge
              [value]="participant.courses.length"
              accent
              [width]="30"
              [fontSize]="11"
            />
          </div>

          <div class="list-scroll">
            @for (course of participant.courses; track $index) {
              <div class="course-row">
                <mat-icon aria-hidden="true">book</mat-icon>
                <span>{{ course }}</span>
              </div>
            } @empty {
              <div class="list-empty" i18n>No enrollments</div>
            }
          </div>
        </section>

        @if (badges().length) {
          <section class="app-card app-modal-card app-badge-carousel-card">
            <div class="app-card-header app-badge-carousel-header">
              <div class="app-badge-carousel-title">
                <span i18n>Badges</span>
                <app-counter-badge [value]="badges().length" [fontSize]="11" />
              </div>

              @if (hasOverflow()) {
                <div class="app-badge-carousel-controls">
                  <button
                    mat-icon-button
                    type="button"
                    class="app-badge-carousel-btn"
                    [disabled]="!canScrollPrev()"
                    (click)="scrollBadges(-1)"
                    i18n-aria-label
                    aria-label="Previous badges"
                  >
                    <mat-icon aria-hidden="true">chevron_left</mat-icon>
                  </button>

                  <button
                    mat-icon-button
                    type="button"
                    class="app-badge-carousel-btn"
                    [disabled]="!canScrollNext()"
                    (click)="scrollBadges(1)"
                    i18n-aria-label
                    aria-label="Next badges"
                  >
                    <mat-icon aria-hidden="true">chevron_right</mat-icon>
                  </button>
                </div>
              }
            </div>

            <div #badgesTrack class="app-badge-carousel-track" (scroll)="updateCarouselState()">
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
            </div>
          </section>
        }
      </div>
    </app-modal-window>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ParticipantProfileDialogComponent {
  private readonly badgeService = inject(BadgeService);
  private readonly badgesTrack = viewChild<ElementRef<HTMLElement>>('badgesTrack');

  /** Participant data injected from the Material dialog trigger. */
  readonly participant = inject<Participant>(MAT_DIALOG_DATA);

  /** Cached badges awarded to this participant. */
  readonly badges = toSignal(this.badgeService.getUserBadges(this.participant.id), {
    initialValue: [],
  });

  /** Whether the horizontal badge strip exceeds the available card width. */
  protected readonly hasOverflow = signal(false);

  /** Whether the badge carousel can scroll backward. */
  protected readonly canScrollPrev = signal(false);

  /** Whether the badge carousel can scroll forward. */
  protected readonly canScrollNext = signal(false);

  constructor() {
    effect((onCleanup) => {
      const track = this.badgesTrack()?.nativeElement;
      if (!track) return;

      this.updateCarouselState();

      const observer = new ResizeObserver(() => this.updateCarouselState());
      observer.observe(track);
      onCleanup(() => observer.disconnect());
    });
  }

  /**
   * Scrolls the horizontal badge strip by approximately three quarters of its visible width.
   *
   * @param direction Scroll direction (`-1` for previous, `1` for next).
   */
  protected scrollBadges(direction: -1 | 1): void {
    const track = this.badgesTrack()?.nativeElement;
    if (!track) return;

    const step = Math.max(track.clientWidth * 0.75, 120);
    track.scrollBy({ left: direction * step, behavior: 'smooth' });
  }

  /**
   * Synchronizes overflow and directional button states with the current scroll offset.
   */
  protected updateCarouselState(): void {
    const track = this.badgesTrack()?.nativeElement;
    if (!track) return;

    const maxScroll = track.scrollWidth - track.clientWidth;
    this.hasOverflow.set(maxScroll > 1);
    this.canScrollPrev.set(track.scrollLeft > 1);
    this.canScrollNext.set(track.scrollLeft < maxScroll - 1);
  }
}
