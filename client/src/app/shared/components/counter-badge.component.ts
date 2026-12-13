/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { booleanAttribute, ChangeDetectionStrategy, Component, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

/**
 * Compact numeric or text counter badge component with an optional total denominator,
 * a stationary vertical divider, and a right-anchored Material icon.
 */
@Component({
  selector: 'app-counter-badge',
  standalone: true,
  imports: [MatIconModule],
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }

    .badge {
      box-sizing: border-box;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      height: var(--app-badge-height, 22px);
      padding: var(--app-badge-padding, 0 7px);
      border-radius: var(--app-radius-sm, 6px);
      border: 1px solid var(--app-badge-border-color, var(--mat-sys-outline-variant));
      background-color: var(--app-badge-bg, var(--mat-sys-surface));
      color: var(--app-badge-color, var(--mat-sys-on-surface));
      font-family: inherit;
      font-weight: 600;
      font-variant-numeric: tabular-nums;
      line-height: 1;
      white-space: nowrap;
      transition:
        background-color 140ms ease,
        border-color 140ms ease,
        color 140ms ease;

      &.accent {
        border-color: var(
          --app-badge-accent-border-color,
          color-mix(in srgb, var(--mat-sys-primary) 28%, transparent)
        );
        background-color: var(--app-badge-accent-bg, var(--app-badge-bg, var(--mat-sys-surface)));
        color: var(--app-badge-accent-color, var(--mat-sys-primary));
      }
    }

    .badge-counter {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 0;
    }

    .badge-value {
      text-align: center;
      line-height: 1;
    }

    .badge-counter.has-total {
      .badge-value {
        flex: 1 1 0;
        min-width: 18px;
        text-align: right;
      }
    }

    .badge-separator {
      flex: 0 0 8px;
      width: 8px;
      text-align: center;
      opacity: 0.45;
      font-weight: 400;
      line-height: 1;
    }

    .badge-total {
      flex: 1 1 0;
      min-width: 18px;
      text-align: left;
      opacity: 0.72;
      font-weight: 500;
      line-height: 1;
    }

    .badge-icon {
      flex-shrink: 0;
      width: var(--app-badge-icon-size, 13px);
      height: var(--app-badge-icon-size, 13px);
      font-size: var(--app-badge-icon-size, 13px);
      line-height: var(--app-badge-icon-size, 13px);
    }
  `,
  template: `
    <span
      class="badge"
      [class.accent]="isAccent()"
      [style.min-width.px]="width() || null"
      [style.height.px]="height() || null"
      [style.font-size.px]="fontSize()"
    >
      <span class="badge-counter" [class.has-total]="total() !== undefined && total() !== null">
        <span class="badge-value">{{ value() }}</span>
        @if (total() !== undefined && total() !== null) {
          <span class="badge-separator" aria-hidden="true">|</span>
          <span class="badge-total">{{ total() }}</span>
        }
      </span>
      @if (icon(); as iconName) {
        <mat-icon class="badge-icon" aria-hidden="true">{{ iconName }}</mat-icon>
      }
    </span>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CounterBadgeComponent {
  /** Primary numeric or string value rendered inside the counter badge. */
  readonly value = input.required<number | string>();

  /** Optional total denominator shown after a vertical bar separator (e.g. `filtered | total`). */
  readonly total = input<number | string>();

  /** Optional Material icon name displayed on the right side of the badge. */
  readonly icon = input<string>();

  /** Applies primary accent styling when present or `true`. */
  readonly isAccent = input(false, { alias: 'accent', transform: booleanAttribute });

  /** Optional minimum width in pixels applied to the inner badge element. */
  readonly width = input<number>();

  /** Optional fixed height in pixels applied to the inner badge element. */
  readonly height = input<number>();

  /** Font size in pixels applied to the inner badge element. */
  readonly fontSize = input(11);
}
