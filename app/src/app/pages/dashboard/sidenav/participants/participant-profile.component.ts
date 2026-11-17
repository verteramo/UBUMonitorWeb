/*
 * Este fichero forma parte de UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { Participant } from '@core/models/participant';
import { AvatarComponent } from '@shared/components/avatar.component';
import { ModalWindowComponent } from '@shared/components/modal-window.component';
import { TimestampComponent } from '@shared/components/timestamp.component';

@Component({
  selector: 'app-participant-profile',
  standalone: true,
  imports: [ModalWindowComponent, MatIconModule, TimestampComponent, AvatarComponent],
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
        color: var(--mat-sys-on-surface);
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
        color: var(--mat-sys-primary);
        text-decoration: none;
        cursor: pointer;

        mat-icon {
          font-size: 15px;
          width: 15px;
          height: 15px;
          flex-shrink: 0;
        }

        span {
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        &:hover {
          text-decoration: underline;
        }
      }
    }

    .section-label {
      margin: 0 0 5px 0;
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--mat-sys-on-surface-variant);
    }

    .access-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      background-color: var(--mat-sys-surface-container-lowest);
      border: 1px solid var(--mat-sys-outline-variant);
      border-radius: var(--app-radius);
      overflow: hidden;
    }

    .access-cell {
      display: flex;
      flex-direction: column;
      gap: 2px;
      padding: 8px 12px;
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
      display: flex;
      align-items: center;
      flex: 1;
      min-height: 36px;
      padding: 6px 10px;
      background-color: var(--mat-sys-surface-container-lowest);
      border: 1px solid var(--mat-sys-outline-variant);
      border-radius: var(--app-radius);
    }

    .tag-list {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }

    .tag {
      display: inline-flex;
      align-items: center;
      padding: 2px 8px;
      font-size: 12px;
      font-weight: 500;
      border-radius: var(--app-radius-sm);
      background-color: var(--mat-sys-surface-container);
      color: var(--mat-sys-on-surface);
      border: 1px solid var(--mat-sys-outline-variant);

      &.tag-primary {
        background-color: color-mix(in srgb, var(--mat-sys-primary) 10%, transparent);
        color: var(--mat-sys-primary);
        border-color: color-mix(in srgb, var(--mat-sys-primary) 30%, transparent);
      }
    }

    .empty-text {
      font-size: 12px;
      color: var(--mat-sys-on-surface-variant);
      font-style: italic;
    }

    .courses-panel {
      display: flex;
      flex-direction: column;
      background-color: var(--mat-sys-surface-container-lowest);
      border: 1px solid var(--mat-sys-outline-variant);
      border-radius: var(--app-radius);
      overflow: hidden;
    }

    .courses-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 7px 12px;
      background-color: var(--mat-sys-surface-container);
      border-bottom: 1px solid var(--mat-sys-outline-variant);
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--mat-sys-on-surface-variant);

      .count-badge {
        padding: 1px 7px;
        border-radius: var(--app-radius-sm);
        font-size: 11px;
        font-weight: 600;
        background-color: var(--mat-sys-surface-container-highest);
        color: var(--mat-sys-on-surface);
        border: 1px solid var(--mat-sys-outline-variant);
      }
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
        <h3 class="section-label" i18n>Platform activity</h3>
        <div class="access-grid">
          <div class="access-cell">
            <div class="access-header">
              <mat-icon>history</mat-icon>
              <span i18n>First platform access</span>
            </div>
            <div class="access-value">
              <app-timestamp [value]="participant.firstAccessTs" />
            </div>
          </div>

          <div class="access-cell">
            <div class="access-header">
              <mat-icon>school</mat-icon>
              <span i18n>Last course access</span>
            </div>
            <div class="access-value">
              <app-timestamp [value]="participant.lastCourseAccessTs" />
            </div>
          </div>

          <div class="access-cell">
            <div class="access-header">
              <mat-icon>login</mat-icon>
              <span i18n>Last platform access</span>
            </div>
            <div class="access-value">
              <app-timestamp [value]="participant.lastAccessTs" />
            </div>
          </div>
        </div>
      </section>

      <section class="meta-grid">
        <div class="meta-column">
          <h3 class="section-label" i18n>Roles</h3>
          <div class="meta-box">
            @if (participant.roles.length) {
              <div class="tag-list">
                @for (role of participant.roles; track $index) {
                  <span class="tag tag-primary">{{ role }}</span>
                }
              </div>
            } @else {
              <span class="empty-text" i18n>No roles assigned</span>
            }
          </div>
        </div>

        <div class="meta-column">
          <h3 class="section-label" i18n>Groups</h3>
          <div class="meta-box">
            @if (participant.groups.length) {
              <div class="tag-list">
                @for (group of participant.groups; track $index) {
                  <span class="tag">{{ group }}</span>
                }
              </div>
            } @else {
              <span class="empty-text" i18n>No groups assigned</span>
            }
          </div>
        </div>
      </section>

      <section class="courses-panel">
        <div class="courses-header">
          <span i18n>Enrollments</span>
          <span class="count-badge">{{ participant.courses.length || 0 }}</span>
        </div>

        <div class="courses-scroll">
          @for (course of participant.courses; track $index) {
            <div class="course-row">
              <mat-icon>book</mat-icon>
              <span [title]="course">{{ course }}</span>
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
  readonly participant = inject<Participant>(MAT_DIALOG_DATA);
}
