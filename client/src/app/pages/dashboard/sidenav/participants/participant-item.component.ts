/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Participant } from '@core/models/participant';
import { AvatarComponent } from '@shared/components/avatar.component';
import { SecondsPipe } from '@shared/pipes/seconds.pipe';
import { TitleCaseNamePipe } from '@shared/pipes/title-case-name.pipe';

/**
 * Virtualized row item displaying a participant's clickable avatar, name,
 * and stacked course and platform last access times.
 */
@Component({
  selector: 'app-participant-item',
  standalone: true,
  imports: [MatTooltipModule, AvatarComponent, SecondsPipe, TitleCaseNamePipe],
  styles: `
    :host {
      display: flex;
      align-items: center;
      gap: 8px;
      flex: 1;
      min-width: 0;
      height: 100%;
    }

    .avatar-trigger {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      padding: 0;
      border: 0;
      border-radius: 50%;
      background: transparent;
      cursor: pointer;
      transition:
        transform 140ms ease,
        box-shadow 140ms ease;

      &:hover {
        transform: scale(1.04);
      }

      &:focus-visible {
        outline: 2px solid var(--app-selection-accent);
        outline-offset: 2px;
      }
    }

    .participant-info {
      display: flex;
      flex-direction: column;
      gap: 1.5px;
      flex: 1;
      min-width: 0;
    }

    .participant-name {
      font-size: 12px;
      font-weight: 500;
      line-height: 1.25;
      color: var(--mat-sys-on-surface);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .access-line {
      display: flex;
      align-items: center;
      gap: 4px;
      min-width: 0;
      font-size: 10px;
      line-height: 1.25;
      color: var(--mat-sys-on-surface-variant);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  `,
  template: `
    <button
      type="button"
      class="avatar-trigger"
      i18n-aria-label="@@dashboard.openParticipantProfile"
      aria-label="Open participant profile"
      i18n-matTooltip="@@dashboard.openProfile"
      matTooltip="Open profile"
      (click)="onOpenProfile($event)"
    >
      <app-avatar [data]="participant()" circle />
    </button>

    <div class="participant-info">
      <span class="participant-name">{{ participant().fullName | titleCaseName }}</span>

      <span class="access-line">
        <span>
          <ng-container i18n="@@dashboard.course">Course:</ng-container>
          @if (participant().lastCourseAccessTs; as courseTs) {
            {{ courseTs | seconds: 'relative' }}
          } @else {
            <ng-container i18n="@@common.never">Never</ng-container>
          }
        </span>
      </span>

      <span class="access-line">
        <span>
          <ng-container i18n="@@dashboard.platform">Platform:</ng-container>
          @if (participant().lastAccessTs; as platformTs) {
            {{ platformTs | seconds: 'relative' }}
          } @else {
            <ng-container i18n="@@common.never">Never</ng-container>
          }
        </span>
      </span>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ParticipantItemComponent {
  /** Participant record to display. */
  readonly participant = input.required<Participant>();

  /** Whether the participant row is currently selected. */
  readonly isSelected = input(false, { alias: 'selected' });

  /** Emitted when the user clicks the avatar to open the participant profile dialog. */
  readonly openProfile = output<Participant>();

  /**
   * Handles avatar click to open participant profile dialog.
   *
   * @param event Mouse click event.
   */
  protected onOpenProfile(event: MouseEvent): void {
    event.stopPropagation();
    this.openProfile.emit(this.participant());
  }
}
