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
import { User } from '@core/models/user';
import { BadgeService } from '@core/services/badge.service';
import { AvatarComponent } from '@shared/components/avatar.component';
import { CounterBadgeComponent } from '@shared/components/counter-badge.component';
import { ModalWindowComponent } from '@shared/components/modal-window.component';
import { PictureComponent } from '@shared/components/picture.component';

/**
 * Modal displaying active Moodle site context, authenticated user account details,
 * and awarded badges in a single-row horizontal carousel.
 */
@Component({
  selector: 'app-user-profile-dialog',
  imports: [
    ModalWindowComponent,
    MatButtonModule,
    MatIconModule,
    MatTooltipModule,
    AvatarComponent,
    CounterBadgeComponent,
    PictureComponent,
  ],
  template: `
    <app-modal-window>
      <div modalHeader class="app-modal-profile-header">
        <app-avatar [data]="user" [size]="62" />

        <div class="app-modal-profile-info">
          <div class="app-modal-title-group">
            <span class="title">{{ user.fullName }}</span>
            @if (user.isAdmin) {
              <app-counter-badge value="Admin" accent [fontSize]="11" />
            }
          </div>

          <div class="app-modal-meta-row">
            <span class="meta-item">
              <mat-icon aria-hidden="true">tag</mat-icon>
              <span>{{ user.id }}</span>
            </span>

            <span class="meta-item">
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

      <div class="app-modal-islands">
        <div class="app-modal-kv-grid">
          <section class="app-card app-modal-card app-modal-subgrid">
            <div class="app-card-header app-modal-full-span">
              <span i18n>Moodle Site</span>
            </div>

            <div class="app-kv-list app-modal-subgrid">
              <div class="app-kv-row app-modal-subgrid">
                <span class="app-kv-key">
                  <mat-icon aria-hidden="true">account_balance</mat-icon>
                  <span i18n>Institution</span>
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
                  <span i18n>Release</span>
                </span>
                <span class="app-kv-value">{{ user.siteRelease || '-' }}</span>
              </div>

              <div class="app-kv-row app-modal-subgrid">
                <span class="app-kv-key">
                  <mat-icon aria-hidden="true">pin</mat-icon>
                  <span i18n>Version</span>
                </span>
                <span class="app-kv-value">{{ user.siteVersion || '-' }}</span>
              </div>

              <div class="app-kv-row app-modal-subgrid">
                <span class="app-kv-key">
                  <mat-icon aria-hidden="true">public</mat-icon>
                  <span i18n>Timezone</span>
                </span>
                <span class="app-kv-value">{{ user.siteTimezone }}</span>
              </div>
            </div>
          </section>

          <section class="app-card app-modal-card app-modal-subgrid">
            <div class="app-card-header app-modal-full-span">
              <span i18n>Account</span>
            </div>

            <div class="app-kv-list app-modal-subgrid">
              <div class="app-kv-row app-modal-subgrid">
                <span class="app-kv-key">
                  <mat-icon aria-hidden="true">badge</mat-icon>
                  <span i18n>First name</span>
                </span>
                <span class="app-kv-value">{{ user.firstName }}</span>
              </div>

              <div class="app-kv-row app-modal-subgrid">
                <span class="app-kv-key">
                  <mat-icon aria-hidden="true">badge</mat-icon>
                  <span i18n>Last name</span>
                </span>
                <span class="app-kv-value">{{ user.lastName }}</span>
              </div>

              <div class="app-kv-row app-modal-subgrid">
                <span class="app-kv-key">
                  <mat-icon aria-hidden="true">translate</mat-icon>
                  <span i18n>Language</span>
                </span>
                <span class="app-kv-value">{{ user.language }}</span>
              </div>

              <div class="app-kv-row app-modal-subgrid">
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
export class UserProfileDialogComponent {
  private readonly badgeService = inject(BadgeService);
  private readonly badgesTrack = viewChild<ElementRef<HTMLElement>>('badgesTrack');

  /** Authenticated user injected from the dialog trigger. */
  readonly user = inject<User>(MAT_DIALOG_DATA);

  /** Cached badges awarded to the authenticated user. */
  readonly badges = toSignal(this.badgeService.getUserBadges(this.user.id), {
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
