/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Participant } from '@core/models/participant';
import {
  LastActivityColorConfig,
  LastActivityRangeUnit,
} from '@core/stores/features/styling.feature';
import { AvatarComponent } from '@shared/components/avatar.component';
import { SecondsPipe } from '@shared/pipes/seconds.pipe';

const SECONDS_PER_UNIT: Record<LastActivityRangeUnit, number> = {
  hours: 3600,
  days: 86400,
  months: 86400 * 30,
  years: 86400 * 365,
};

/**
 * Resolves the color for a Unix timestamp (in seconds) against ordered age ranges.
 *
 * @param timestamp Unix epoch timestamp in seconds, or falsy when never accessed.
 * @param config Active color range configuration.
 * @param nowSeconds Current epoch time in seconds.
 * @returns Resolved CSS color string, or `undefined` when coloring is disabled.
 */
function resolveAccessColor(
  timestamp: number | null | undefined,
  config: LastActivityColorConfig | null | undefined,
  nowSeconds: number,
): string | undefined {
  if (!config?.enabled) {
    return undefined;
  }

  if (!timestamp) {
    return config.neverColor ?? config.fallbackColor;
  }

  const elapsedSeconds = Math.max(0, nowSeconds - timestamp);

  for (const range of config.ranges) {
    const unitSeconds = SECONDS_PER_UNIT[range.unit];
    const elapsedInUnit = elapsedSeconds / unitSeconds;
    if (elapsedInUnit <= range.maxValue) {
      return range.color;
    }
  }

  return config.fallbackColor;
}

/**
 * Virtualized row item displaying a participant's clickable avatar, name,
 * and stacked course and platform last access times with optional age color coding.
 */
@Component({
  selector: 'app-participant-item',
  standalone: true,
  imports: [MatTooltipModule, AvatarComponent, SecondsPipe],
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

    .access-dot {
      flex-shrink: 0;
      width: 5px;
      height: 5px;
      border-radius: 50%;
      background-color: currentColor;
    }
  `,
  template: `
    <button
      type="button"
      class="avatar-trigger"
      i18n-aria-label
      aria-label="Open participant profile"
      i18n-matTooltip
      matTooltip="Open profile"
      (click)="onOpenProfile($event)"
    >
      <app-avatar [data]="participant()" circle />
    </button>

    <div class="participant-info">
      <span class="participant-name">{{ participant().fullName }}</span>

      <span class="access-line" [style.color]="courseAccessColor() ?? null">
        @if (courseAccessColor()) {
          <span class="access-dot" aria-hidden="true"></span>
        }
        <span>
          <ng-container i18n>Course:</ng-container>
          @if (participant().lastCourseAccessTs; as courseTs) {
            {{ courseTs | seconds: 'relative' }}
          } @else {
            <ng-container i18n>Never</ng-container>
          }
        </span>
      </span>

      <span class="access-line" [style.color]="platformAccessColor() ?? null">
        @if (platformAccessColor()) {
          <span class="access-dot" aria-hidden="true"></span>
        }
        <span>
          <ng-container i18n>Platform:</ng-container>
          @if (participant().lastAccessTs; as platformTs) {
            {{ platformTs | seconds: 'relative' }}
          } @else {
            <ng-container i18n>Never</ng-container>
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

  /** Optional color range configuration for course and platform access times. */
  readonly colorConfig = input<LastActivityColorConfig | null>(null);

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

  /** Resolved CSS color for the participant's last course access timestamp. */
  protected readonly courseAccessColor = computed(() => {
    const nowSeconds = Math.floor(Date.now() / 1000);
    return resolveAccessColor(
      this.participant().lastCourseAccessTs,
      this.colorConfig(),
      nowSeconds,
    );
  });

  /** Resolved CSS color for the participant's last platform access timestamp. */
  protected readonly platformAccessColor = computed(() => {
    const nowSeconds = Math.floor(Date.now() / 1000);
    return resolveAccessColor(this.participant().lastAccessTs, this.colorConfig(), nowSeconds);
  });
}
