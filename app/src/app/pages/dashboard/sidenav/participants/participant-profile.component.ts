/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Participant } from '@core/models/participant';
import { AvatarComponent } from '@shared/components/avatar.component';
import { BadgeComponent } from '@shared/components/badge.component';
import { ModalWindowComponent } from '@shared/components/modal-window.component';
import { SecondsPipe } from '@shared/pipes/seconds.pipe';

/**
 * Participant detail modal displaying platform activity, assigned roles/groups, and course enrollments.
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
  ],
  styles: `
    .participant-header {
      display: flex;
      align-items: center;
      gap: 14px;
      flex: 1;
      min-width: 0;
    }

    .participant-info {
      display: flex;
      flex-direction: column;
      gap: 3px;
      min-width: 0;
      flex: 1;

      .name {
        font-size: 16px;
        font-weight: 600;
        line-height: 1.25;
        color: inherit;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .email {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        width: fit-content;
        max-width: 100%;
        font-size: 13px;
        color: var(--app-link-color);
        text-decoration: none;
        cursor: pointer;

        &:hover {
          color: var(--app-link-color-hover);
          text-decoration: underline;
        }

        mat-icon {
          font-size: 15px;
          width: 15px;
          height: 15px;
          flex-shrink: 0;
          color: inherit;
        }

        span {
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
      }
    }

    .access-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }

    .access-cell {
      display: flex;
      flex-direction: column;
      gap: 3px;
      padding: 9px 12px;
      min-width: 0;

      &:not(:last-child) {
        border-right: 1px solid var(--mat-sys-outline-variant);
      }

      .access-header {
        display: flex;
        align-items: center;
        gap: 6px;
        font-size: 11px;
        font-weight: 600;
        color: var(--mat-sys-on-surface-variant);

        mat-icon {
          font-size: 14px;
          width: 14px;
          height: 14px;
          flex-shrink: 0;
          color: var(--mat-sys-primary);
        }

        span {
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
      }

      .access-value {
        font-size: 12.5px;
        font-weight: 500;
        color: var(--mat-sys-on-surface);
        padding-left: 20px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
    }

    .meta-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 14px;
    }

    .meta-column {
      display: flex;
      flex-direction: column;
      min-width: 0;
    }

    .meta-box {
      justify-content: center;
      flex: 1;
      min-height: 38px;
      padding: 7px 10px;
    }

    .empty-text {
      font-size: 12px;
      color: var(--mat-sys-on-surface-variant);
    }

    .courses-scroll {
      height: 210px;
      overflow-y: auto;
      overflow-x: hidden;
    }

    .course-row {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 7px 12px;
      font-size: 13px;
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

    .courses-empty {
      display: flex;
      align-items: center;
      justify-content: center;
      height: 100%;
      font-size: 12.5px;
      color: var(--mat-sys-on-surface-variant);
    }

    @media (max-width: 680px) {
      .access-grid,
      .meta-grid {
        grid-template-columns: 1fr;
      }

      .access-cell:not(:last-child) {
        border-right: none;
        border-bottom: 1px solid var(--mat-sys-outline-variant);
      }
    }
  `,
  template: `
    <app-modal-window>
      <div modalHeader class="participant-header">
        <app-avatar [data]="participant" [size]="52" />
        <div class="participant-info">
          <span class="name">{{ participant.fullName }}</span>
          <a [href]="'mailto:' + participant.email" class="email">
            <mat-icon>mail</mat-icon>
            <span>{{ participant.email }}</span>
          </a>
        </div>
      </div>

      <section>
        <h3 class="app-section-label" i18n>Platform activity</h3>
        <div class="app-card access-grid">
          <div class="access-cell">
            <div class="access-header">
              <mat-icon>history</mat-icon>
              <span i18n>First platform access</span>
            </div>
            <div class="access-value">
              {{
                participant.firstAccessTs != null
                  ? (participant.firstAccessTs | seconds: 'relative')
                  : '-'
              }}
            </div>
          </div>

          <div class="access-cell">
            <div class="access-header">
              <mat-icon>login</mat-icon>
              <span i18n>Last platform access</span>
            </div>
            <div class="access-value">
              {{
                participant.lastAccessTs != null
                  ? (participant.lastAccessTs | seconds: 'relative')
                  : '-'
              }}
            </div>
          </div>

          <div class="access-cell">
            <div class="access-header">
              <mat-icon>school</mat-icon>
              <span i18n>Last course access</span>
            </div>
            <div class="access-value">
              {{
                participant.lastCourseAccessTs != null
                  ? (participant.lastCourseAccessTs | seconds: 'relative')
                  : '-'
              }}
            </div>
          </div>
        </div>
      </section>

      <section class="meta-grid">
        <div class="meta-column">
          <h3 class="app-section-label" i18n>Roles</h3>
          <div class="app-card meta-box">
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

        <div class="meta-column">
          <h3 class="app-section-label" i18n>Groups</h3>
          <div class="app-card meta-box">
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

      <section class="app-card">
        <div class="app-card-header">
          <span i18n>Enrollments</span>
          <app-badge [value]="participant.courses.length" accent [width]="36" [fontSize]="11" />
        </div>

        <div class="courses-scroll">
          @for (course of participant.courses; track $index) {
            <div class="course-row">
              <mat-icon>book</mat-icon>
              <span [matTooltip]="course">{{ course }}</span>
            </div>
          } @empty {
            <div class="courses-empty" i18n>No enrollments</div>
          }
        </div>
      </section>
    </app-modal-window>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ParticipantProfileComponent {
  /** Participant data injected from the Material dialog trigger. */
  readonly participant = inject<Participant>(MAT_DIALOG_DATA);
}
