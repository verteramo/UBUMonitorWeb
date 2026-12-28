/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

/**
 * Compact header badge displaying filtered and effective selected item counts.
 */
@Component({
  selector: 'app-panel-count-badge',
  imports: [MatIconModule],
  styles: `
    :host {
      box-sizing: border-box;
      display: grid;
      grid-template-columns: 44px 1px 44px;
      align-items: center;
      height: 22px;
      border-radius: var(--app-radius-sm);
      border: 1px solid color-mix(in srgb, var(--mat-sys-outline-variant) 55%, transparent);
      background-color: color-mix(
        in srgb,
        var(--mat-sys-surface-container-lowest) 65%,
        transparent
      );
      font-size: 11px;
      font-weight: 500;
      font-variant-numeric: tabular-nums;
      line-height: 1;
      user-select: none;
      flex-shrink: 0;
    }

    .badge-divider {
      width: 1px;
      height: 12px;
      background-color: color-mix(in srgb, var(--mat-sys-on-surface-variant) 18%, transparent);
    }

    .badge-segment {
      display: flex;
      align-items: center;
      justify-content: flex-end;
      gap: 4px;
      height: 100%;
      padding: 0 6px;
      color: var(--mat-sys-on-surface-variant);

      mat-icon {
        width: 13px;
        height: 13px;
        font-size: 13px;
        line-height: 13px;
        flex-shrink: 0;
      }
    }
  `,
  template: `
    <span class="badge-segment">
      <span>{{ filteredCount() }}</span>
      <mat-icon aria-hidden="true">visibility</mat-icon>
    </span>
    <span class="badge-divider" aria-hidden="true"></span>
    <span class="badge-segment">
      <span>{{ effectiveCount() }}</span>
      <mat-icon aria-hidden="true">{{ selectionIcon() }}</mat-icon>
    </span>
  `,
  host: {
    '[attr.aria-label]': 'ariaLabel()',
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PanelCountBadgeComponent {
  /** Number of items matching the active search and domain filters. */
  readonly filteredCount = input.required<number>();

  /** Number of effective selected items. */
  readonly effectiveCount = input.required<number>();

  /** Whether selection is intersected with the filtered collection. */
  readonly isIntersected = input.required<boolean>();

  protected readonly selectionIcon = computed(() =>
    this.isIntersected() ? 'join_inner' : 'check_box',
  );

  protected readonly ariaLabel = computed(
    () => $localize`:@@shared.filteredEffective:Filtered: ${this.filteredCount()} · Effective: ${this.effectiveCount()}`,
  );
}
