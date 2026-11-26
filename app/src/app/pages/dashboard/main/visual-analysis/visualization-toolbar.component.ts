/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { ChangeDetectionStrategy, Component, computed, inject, input, model } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MetricsStore } from '@pages/dashboard/sidenav/metrics/metrics.store';
import {
  VisualizationDefinition,
  VisualizationGroup,
  VisualizationGroups,
  VisualizationRegistry,
} from './visualizations/visualization.config';

/**
 * Toolbar component for the visual analysis workspace.
 *
 * Derives available visualizations directly from {@link VisualizationRegistry} for the
 * active metric category and groups them by analytical purpose.
 */
@Component({
  selector: 'app-visualization-toolbar',
  standalone: true,
  imports: [MatIconModule, MatTooltipModule],
  host: {
    '[class.is-disabled]': 'disabled()',
  },
  styles: `
    :host {
      display: block;
      flex-shrink: 0;
    }

    .toolbar-container {
      display: flex;
      align-items: stretch;
      flex-wrap: nowrap;
      gap: 10px;
      padding: 5px var(--app-island-padding);
      background-color: var(--app-subbar-surface);
      border-bottom: 1px solid var(--mat-sys-outline-variant);
      transition: opacity 140ms ease;
    }

    :host(.is-disabled) .toolbar-container {
      opacity: 0.55;
    }

    .toolbar-group {
      display: flex;
      flex-direction: column;
      gap: 3px;
      flex-shrink: 0;

      &:not(:last-of-type) {
        padding-right: 10px;
        border-right: 1px solid var(--mat-sys-outline-variant);
      }
    }

    .group-label {
      padding-inline: 3px;
      transition:
        color 140ms ease,
        opacity 140ms ease;

      &.active {
        color: var(--app-selection-accent);
        opacity: 1;
      }
    }

    .group-buttons {
      display: inline-flex;
      align-items: center;
      gap: 3px;
    }

    .visualization-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 28px;
      height: 25px;
      padding: 0;
      box-sizing: border-box;
      border-radius: var(--app-radius-sm);
      border: 1px solid transparent;
      background-color: transparent;
      color: var(--mat-sys-on-surface-variant);
      cursor: pointer;
      transition:
        background-color 140ms ease,
        color 140ms ease,
        border-color 140ms ease;

      mat-icon {
        font-size: 16px;
        width: 16px;
        height: 16px;
        line-height: 16px;
      }

      &:disabled {
        cursor: default;
        pointer-events: none;
      }

      &:focus-visible {
        outline: 2px solid var(--app-selection-accent);
        outline-offset: 1px;
      }

      &:hover:not(.active):not(:disabled) {
        background-color: var(--mat-sys-surface-container);
        border-color: var(--mat-sys-outline-variant);
        color: var(--mat-sys-on-surface);
      }

      &.active {
        background-color: var(--mat-sys-surface);
        border-color: var(--app-selection-border);
        color: var(--app-selection-accent);
      }
    }
  `,
  template: `
    <div
      class="toolbar-container"
      role="toolbar"
      i18n-aria-label
      aria-label="Visualizations"
      [attr.aria-disabled]="disabled()"
    >
      @for (group of toolbarGroups(); track group.id) {
        <div class="toolbar-group" role="group" [attr.aria-label]="group.label">
          <span
            class="app-eyebrow-label group-label"
            [class.active]="!disabled() && group.isActive"
          >
            {{ group.label }}
          </span>

          <div class="group-buttons">
            @for (visualization of group.options; track visualization.id) {
              <button
                type="button"
                class="visualization-btn"
                [disabled]="disabled()"
                [class.active]="!disabled() && selectedVisualization() === visualization.id"
                [attr.aria-pressed]="!disabled() && selectedVisualization() === visualization.id"
                [attr.aria-label]="visualization.label"
                [matTooltip]="visualization.label"
                [matTooltipDisabled]="disabled()"
                (click)="onSelectVisualization(visualization.id)"
              >
                <mat-icon aria-hidden="true">{{ visualization.icon }}</mat-icon>
              </button>
            }
          </div>
        </div>
      }
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VisualizationToolbarComponent {
  private readonly metricsStore = inject(MetricsStore);

  /** Identifier of the currently selected visualization. */
  readonly selectedVisualization = model.required<string>();

  /** Disables visualization switching when the workspace has no data to display. */
  readonly disabled = input<boolean>(false);

  /** Visualizations supported by the active metric category. */
  private readonly availableVisualizations = computed(() => {
    const activeCategory = this.metricsStore.category();
    return VisualizationRegistry.filter((visualization) =>
      visualization.categories.includes(activeCategory),
    );
  });

  /** Non-empty visualization groups ordered according to {@link VisualizationGroups}. */
  protected readonly toolbarGroups = computed(() => {
    const current = this.selectedVisualization();
    const byGroup = new Map<VisualizationGroup, VisualizationDefinition[]>();

    for (const visualization of this.availableVisualizations()) {
      const list = byGroup.get(visualization.group);
      if (list) {
        list.push(visualization);
      } else {
        byGroup.set(visualization.group, [visualization]);
      }
    }

    return VisualizationGroups.flatMap((group) => {
      const options = byGroup.get(group.id);
      if (!options?.length) return [];

      return [
        {
          ...group,
          options,
          isActive: options.some((opt) => opt.id === current),
        },
      ];
    });
  });

  /**
   * Updates the active visualization selection.
   *
   * @param visualizationId Identifier of the selected visualization.
   */
  protected onSelectVisualization(visualizationId: string): void {
    if (!this.disabled()) {
      this.selectedVisualization.set(visualizationId);
    }
  }
}
