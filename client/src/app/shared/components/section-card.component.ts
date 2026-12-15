/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Pure structural card container providing a standardized header with a leading heading,
 * a trailing `[cardActions]` projection slot, and a body area with uniform empty-state fallback.
 * Remains completely agnostic of the projected header actions or body content.
 */
@Component({
  selector: 'app-section-card',
  host: {
    class: 'app-card app-modal-card',
    '[class.app-modal-subgrid]': 'subgrid()',
  },
  styles: `
    .section-card-header {
      justify-content: space-between;
      gap: 8px;

      &.app-modal-full-span {
        grid-column: 1 / -1;
      }
    }

    .section-card-heading {
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .section-card-actions {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      flex-shrink: 0;
    }

    .section-card-empty {
      display: flex;
      align-items: center;
      padding: 4px 8px;
      min-height: 30px;
      font-size: 12px;
      color: var(--mat-sys-on-surface-variant);

      &.centered {
        justify-content: center;
      }
    }
  `,
  template: `
    <div class="app-card-header section-card-header" [class.app-modal-full-span]="subgrid()">
      <span class="section-card-heading">{{ heading() }}</span>

      <div class="section-card-actions">
        <ng-content select="[cardActions]" />
      </div>
    </div>

    @if (empty()) {
      <div
        class="section-card-empty"
        [class.centered]="centerEmpty()"
        [style.min-height]="minBodyHeight()"
      >
        <span>{{ emptyMessage() }}</span>
      </div>
    } @else {
      <ng-content />
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SectionCardComponent {
  /** Section heading displayed on the left side of the card header. */
  readonly heading = input.required<string>();

  /** When `true`, renders {@link emptyMessage} instead of projected body content. */
  readonly empty = input<boolean>(false);

  /** Localized message rendered when {@link empty} is `true`. */
  readonly emptyMessage = input<string>('');

  /** Centers {@link emptyMessage} horizontally and vertically inside the empty body. */
  readonly centerEmpty = input<boolean>(false);

  /** Optional minimum height (CSS length) reserved for the empty state body to prevent layout shifts. */
  readonly minBodyHeight = input<string | null>(null);

  /** Applies CSS subgrid alignment classes when hosting key-value tables (`app-kv-list`). */
  readonly subgrid = input<boolean>(false);
}
