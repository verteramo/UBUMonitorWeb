/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import {
  ChangeDetectionStrategy,
  Component,
  TemplateRef,
  effect,
  inject,
  input,
  model,
  output,
} from '@angular/core';
import { MetricCategory } from '@core/models/log-entry';
import { TimeGrouping } from '../queries/time-axis';
import { DEFAULT_VIS_OPTIONS, VisOptions } from '../vis.store';
import { VisButtonbarComponent } from './vis-buttonbar.component';
import { VisFilterbarComponent } from './vis-filterbar.component';
import { VisToolbarStore } from './vis-toolbar.store';

/**
 * Reusable container toolbar component for the visual analysis workspace.
 *
 * Coordinates the visualization selector row ({@link VisButtonbarComponent}) with the
 * temporal/date filter and export row ({@link VisFilterbarComponent}) via the shared
 * workspace {@link VisToolbarStore}.
 */
@Component({
  selector: 'app-vis-toolbar',
  standalone: true,
  imports: [VisButtonbarComponent, VisFilterbarComponent],
  host: {
    '[class.is-disabled]': 'toolbarStore.disabled()',
  },
  styles: `
    :host {
      display: block;
      flex-shrink: 0;
    }

    .toolbar-container {
      display: flex;
      flex-direction: column;
      gap: 7px;
      padding: 6px var(--app-island-padding);
      background-color: var(--app-subbar-surface);
      border-bottom: 1px solid var(--mat-sys-outline-variant);
      transition: opacity 140ms ease;
    }

    :host(.is-disabled) .toolbar-container {
      opacity: 0.55;
    }

    .toolbar-divider {
      width: 100%;
      height: 1px;
      background-color: color-mix(in srgb, var(--mat-sys-outline-variant) 65%, transparent);
    }
  `,
  template: `
    <div
      class="toolbar-container"
      role="toolbar"
      i18n-aria-label="@@dashboard.visualizations"
      aria-label="Visualizations"
      [attr.aria-disabled]="toolbarStore.disabled()"
    >
      <app-vis-buttonbar (visualizationSelect)="onVisualizationSelect($event)" />

      <div class="toolbar-divider" aria-hidden="true"></div>

      <app-vis-filterbar
        [extraControls]="extraControls()"
        (timeGroupingChange)="timeGroupingChange.emit($event)"
        (startDateChange)="startDateChange.emit($event)"
        (endDateChange)="endDateChange.emit($event)"
        (clearDateRange)="clearDateRange.emit()"
      />
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VisToolbarComponent {
  protected readonly toolbarStore = inject(VisToolbarStore);

  /** Active Moodle course identifier prefixed to exported filenames. */
  readonly courseId = input<number | string | null>(null);

  /** Active metric category determining available visualizations. */
  readonly category = input<MetricCategory>('components');

  /** Two-way bound identifier of the currently selected visualization. */
  readonly selectedVisualization = model.required<string>();

  /** Active temporal grouping mode. */
  readonly timeGrouping = input<TimeGrouping>('all');

  /** Current start date displayed in the date-range picker. */
  readonly startDate = input<Date | null>(null);

  /** Current end date displayed in the date-range picker. */
  readonly endDate = input<Date | null>(null);

  /** Minimum selectable date in the date-range picker. */
  readonly minDate = input<Date | null>(null);

  /** Maximum selectable date in the date-range picker. */
  readonly maxDate = input<Date | null>(null);

  /** Whether the user has set an explicit date range differing from defaults. */
  readonly hasCustomDateRange = input<boolean>(false);

  /** Active visualization display options used to resolve capability flags. */
  readonly options = input<VisOptions>(DEFAULT_VIS_OPTIONS);

  /** Disables toolbar controls when there is no selection data. */
  readonly disabled = input<boolean>(false);

  /** Optional chart-specific action template projected into the filterbar. */
  readonly extraControls = input<TemplateRef<unknown> | null>(null);

  /** Emitted when the user toggles a temporal grouping chip. */
  readonly timeGroupingChange = output<TimeGrouping>();

  /** Emitted when the user selects or clears the start date. */
  readonly startDateChange = output<Date | null>();

  /** Emitted when the user selects or clears the end date. */
  readonly endDateChange = output<Date | null>();

  /** Emitted when the user resets the custom date range. */
  readonly clearDateRange = output<void>();

  constructor() {
    effect(() => {
      this.toolbarStore.syncState({
        courseId: this.courseId(),
        category: this.category(),
        selectedVisualizationId: this.selectedVisualization(),
        timeGrouping: this.timeGrouping(),
        startDate: this.startDate(),
        endDate: this.endDate(),
        minDate: this.minDate(),
        maxDate: this.maxDate(),
        hasCustomDateRange: this.hasCustomDateRange(),
        options: this.options(),
        disabled: this.disabled(),
      });
    });

    effect(() => {
      const resolvedId = this.toolbarStore.selectedVisualization();
      if (resolvedId !== this.selectedVisualization()) {
        this.selectedVisualization.set(resolvedId);
      }
    });
  }

  /** Propagates user visualization selection to the two-way model. */
  protected onVisualizationSelect(visualizationId: string): void {
    this.selectedVisualization.set(visualizationId);
  }
}
