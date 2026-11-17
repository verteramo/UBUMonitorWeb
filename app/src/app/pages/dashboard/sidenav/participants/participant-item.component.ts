/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatIconModule } from '@angular/material/icon';
import { Participant } from '@core/models/participant';
import { TimeAgoPipe } from '@core/pipes/time-ago.pipe';
import { AvatarComponent } from '@shared/components/avatar.component';

@Component({
  selector: 'app-participant-item',
  standalone: true,
  imports: [MatIconModule, MatCheckboxModule, TimeAgoPipe, MatButtonModule, AvatarComponent],
  styles: `
    :host {
      display: block;
      width: 100%;
      max-width: 100%;
      overflow: hidden;
    }

    article {
      display: flex;
      align-items: center;
      gap: 10px;
      width: 100%;
      box-sizing: border-box;
      padding: 6px 8px 6px 12px;
      overflow: hidden;
      cursor: pointer;
      transition: background-color 0.2s ease;
      border-bottom: 1px solid var(--mat-sys-outline-variant);

      &:hover {
        background-color: color-mix(in srgb, var(--mat-sys-primary) 7%, var(--mat-sys-surface));
      }

      &.selected {
        background-color: color-mix(in srgb, var(--mat-sys-primary) 14%, var(--mat-sys-surface));

        &:hover {
          background-color: color-mix(in srgb, var(--mat-sys-primary) 19%, var(--mat-sys-surface));
        }
      }

      &.selected,
      &:hover {
        .avatar-action-container {
          app-avatar {
            display: none;
          }
          mat-checkbox {
            display: flex !important;
          }
        }
      }

      .avatar-action-container {
        width: 32px;
        height: 32px;
        flex-shrink: 0;
        display: flex;
        align-items: center;
        justify-content: center;

        mat-checkbox {
          display: none !important;
        }
      }
    }

    .participant-details {
      display: flex;
      flex-direction: column;
      justify-content: center;
      gap: 1px;
      flex: 1;
      min-width: 0;
      overflow: hidden;

      strong,
      small {
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      strong {
        color: var(--mat-sys-on-surface);
        font-weight: 500;
        font-size: 13px;
        line-height: 1.2;
      }

      small {
        color: var(--mat-sys-on-surface-variant);
        font-size: 11px;
        line-height: 1.1;
      }
    }

    .profile-btn {
      flex-shrink: 0;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 32px;
      height: 32px;
      padding: 0;
      color: var(--mat-sys-on-surface-variant);
      transform: scale(0.9);
    }
  `,
  template: `
    <article [class.selected]="selected()" (click)="toggle.emit(participant().id)">
      <div class="avatar-action-container">
        <app-avatar [data]="participant()" />
        <mat-checkbox [checked]="selected()" style="pointer-events: none" />
      </div>

      <div class="participant-details">
        <strong [title]="participant().fullName">{{ participant().fullName }}</strong>
        <small i18n>Course: {{ participant().lastCourseAccessTs | timeAgo }}</small>
        <small i18n>Platform: {{ participant().lastAccessTs | timeAgo }}</small>
      </div>

      <button
        mat-icon-button
        class="profile-btn"
        type="button"
        (click)="onProfileClick($event)"
        i18n-title
        title="View profile"
      >
        <mat-icon>account_circle</mat-icon>
      </button>
    </article>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ParticipantItemComponent {
  readonly participant = input.required<Participant>();
  readonly selected = input<boolean>(false);

  readonly toggle = output<number>();
  readonly openProfile = output<Participant>();

  onProfileClick(event: MouseEvent): void {
    event.stopPropagation();
    this.openProfile.emit(this.participant());
  }
}
