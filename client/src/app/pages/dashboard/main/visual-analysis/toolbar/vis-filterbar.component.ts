/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  TemplateRef,
  inject,
  input,
  output,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { provideNativeDateAdapter } from '@angular/material/core';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatTooltipModule } from '@angular/material/tooltip';
import { TimeGrouping } from '../queries/time-axis';
import { VisToolbarStore } from './vis-toolbar.store';

type GroupingChipOption = {
  value: Exclude<TimeGrouping, 'all'>;
  tooltip: string;
  icon: string;
};

const CYCLIC_GROUPING_CHIPS: readonly GroupingChipOption[] = [
  { value: 'hour', tooltip: $localize`Hour`, icon: 'schedule' },
  { value: 'weekday', tooltip: $localize`Weekday`, icon: 'calendar_view_week' },
];

const CALENDAR_GROUPING_CHIPS: readonly GroupingChipOption[] = [
  { value: 'day', tooltip: $localize`Day`, icon: 'today' },
  { value: 'week', tooltip: $localize`Week`, icon: 'date_range' },
  { value: 'month', tooltip: $localize`Month`, icon: 'calendar_month' },
];

/**
 * Compact filter and configuration toolbar for the visual analysis view containing temporal
 * grouping chips, native date-range filter, and a subtly separated right-hand zone for
 * visualization-specific controls projected via {@link extraControls}.
 */
@Component({
  selector: 'app-vis-filterbar',
  standalone: true,
  imports: [
    NgTemplateOutlet,
    MatButtonModule,
    MatDatepickerModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatTooltipModule,
  ],
  providers: [provideNativeDateAdapter()],
  host: {
    '[class.is-disabled]': 'toolbarStore.disabled()',
  },
  styles: `
    :host {
      display: flex;
      align-items: center;
      justify-content: flex-start;
      flex-wrap: wrap;
      gap: 6px;
    }

    :host(.is-disabled) {
      opacity: 0.55;
      pointer-events: none;
    }

    .grouping-chip {
      box-sizing: border-box;
      display: inline-flex;
      align-items: center;
      gap: 1.5px;
      height: 28px;
      padding: 2px 3px;
      border-radius: var(--app-radius-sm);
      border: 1px solid var(--mat-sys-outline);
      background-color: var(--app-workspace-surface);
      transition: opacity 130ms ease;

      &.is-disabled {
        opacity: 0.48;
        pointer-events: none;
      }
    }

    .chart-controls-area {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      margin-inline-start: auto;
    }

    .toolbar-vertical-divider {
      width: 1px;
      height: 20px;
      flex-shrink: 0;
      background-color: color-mix(in srgb, var(--mat-sys-outline-variant) 75%, transparent);
    }

    .extra-controls-group {
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }

    .chip-divider {
      width: 1px;
      height: 14px;
      margin-inline: 2px;
      flex-shrink: 0;
      background-color: var(--mat-sys-outline-variant);
    }

    .grouping-toggle,
    ::ng-deep .extra-controls-group .filterbar-toggle {
      box-sizing: border-box;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 22px;
      height: 22px;
      padding: 0;
      border: 1px solid transparent;
      border-radius: calc(var(--app-radius-sm) - 1px);
      background: transparent;
      color: var(--mat-sys-on-surface-variant);
      cursor: pointer;
      transition:
        background-color 130ms ease,
        border-color 130ms ease,
        color 130ms ease;

      mat-icon {
        font-size: 14.5px;
        width: 14.5px;
        height: 14.5px;
        line-height: 14.5px;
      }

      &:hover:not(:disabled) {
        background-color: var(--mat-sys-surface-container-low);
        color: var(--mat-sys-on-surface);
      }

      &.active {
        background-color: var(--app-selection-bg);
        border-color: color-mix(in srgb, var(--app-selection-accent) 45%, transparent);
        color: var(--app-selection-accent);
      }

      &:focus-visible {
        outline: 2px solid var(--app-selection-accent);
        outline-offset: 1px;
      }
    }

    ::ng-deep .mat-mdc-form-field.vis-compact-field {
      --mat-form-field-container-height: 28px;
      --mat-form-field-container-vertical-padding: 3px;
      --mdc-outlined-text-field-outline-color: var(--mat-sys-outline);
      --mdc-outlined-text-field-hover-outline-color: var(--mat-sys-outline);
      font-size: 11.5px;

      .mat-mdc-text-field-wrapper {
        height: 28px !important;
        min-height: 28px !important;
        padding: 0 7px !important;
        background-color: var(--app-workspace-surface);
      }

      .mat-mdc-form-field-flex,
      .mat-mdc-form-field-infix {
        display: flex !important;
        align-items: center !important;
        height: 28px !important;
        min-height: 28px !important;
        padding-top: 0 !important;
        padding-bottom: 0 !important;
      }

      .mat-mdc-input-element {
        font-size: 11.5px;
        line-height: 1.2;
      }
    }

    .date-range-field {
      width: 212px;
      flex-shrink: 0;
      --mdc-icon-button-state-layer-size: 20px;
      --mat-icon-button-state-layer-size: 20px;
      --mdc-icon-button-icon-size: 14.5px;
      --mat-icon-button-icon-size: 14.5px;

      ::ng-deep .mat-date-range-input-inner,
      ::ng-deep .mat-date-range-input-separator {
        font-size: 11.5px;
        line-height: 1.2;
      }

      ::ng-deep .mat-date-range-input-separator {
        margin-inline: 3px;
      }

      ::ng-deep .mat-mdc-form-field-icon-suffix {
        display: inline-flex;
        align-items: center;
        justify-content: flex-end;
        gap: 2px;
        height: 28px;
        padding-right: 0;
      }

      ::ng-deep .mat-mdc-datepicker-toggle {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 20px;
        height: 20px;

        .mat-mdc-icon-button.mat-mdc-button-base {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 20px;
          height: 20px;
          min-width: 20px;
          min-height: 20px;
          padding: 0;
          color: var(--mat-sys-on-surface-variant);

          .mat-icon,
          mat-icon,
          svg,
          .mdc-button__icon {
            font-size: 14.5px !important;
            width: 14.5px !important;
            height: 14.5px !important;
            line-height: 14.5px !important;
          }

          .mat-mdc-button-touch-target {
            display: none;
          }
        }
      }

      .clear-date-btn {
        box-sizing: border-box;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 16px;
        height: 16px;
        padding: 0;
        line-height: 1;
        color: var(--mat-sys-on-surface-variant);
        cursor: pointer;

        mat-icon {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          font-size: 13.5px;
          width: 13.5px;
          height: 13.5px;
          line-height: 13.5px;
        }

        &:hover {
          color: var(--mat-sys-on-surface);
        }

        ::ng-deep .mat-mdc-button-touch-target {
          display: none;
        }
      }
    }
  `,
  template: `
    @let groupingDisabled = toolbarStore.isTimeGroupingDisabled();
    @let currentGrouping = toolbarStore.timeGrouping();

    <div
      class="app-icon-group grouping-chip"
      role="group"
      i18n-aria-label
      aria-label="Grouping"
      [class.is-disabled]="groupingDisabled"
    >
      @for (chip of cyclicGroupingChips; track chip.value) {
        @let isActive = !groupingDisabled && currentGrouping === chip.value;
        <button
          type="button"
          class="grouping-toggle"
          [disabled]="groupingDisabled"
          [class.active]="isActive"
          [attr.aria-pressed]="isActive"
          [attr.aria-label]="chip.tooltip"
          [matTooltip]="chip.tooltip"
          [matTooltipDisabled]="groupingDisabled"
          (click)="onToggleTimeGrouping(chip.value)"
        >
          <mat-icon aria-hidden="true">{{ chip.icon }}</mat-icon>
        </button>
      }

      <span class="chip-divider" aria-hidden="true"></span>

      @for (chip of calendarGroupingChips; track chip.value) {
        @let isActive = !groupingDisabled && currentGrouping === chip.value;
        <button
          type="button"
          class="grouping-toggle"
          [disabled]="groupingDisabled"
          [class.active]="isActive"
          [attr.aria-pressed]="isActive"
          [attr.aria-label]="chip.tooltip"
          [matTooltip]="chip.tooltip"
          [matTooltipDisabled]="groupingDisabled"
          (click)="onToggleTimeGrouping(chip.value)"
        >
          <mat-icon aria-hidden="true">{{ chip.icon }}</mat-icon>
        </button>
      }
    </div>

    @let dateDisabled = toolbarStore.isDateRangeDisabled();
    <mat-form-field
      appearance="outline"
      subscriptSizing="dynamic"
      class="vis-compact-field date-range-field"
      i18n-aria-label
      aria-label="Date range"
    >
      <mat-date-range-input
        [rangePicker]="rangePicker"
        [disabled]="dateDisabled"
        [min]="toolbarStore.minDate()"
        [max]="toolbarStore.maxDate()"
      >
        <input
          matStartDate
          i18n-placeholder
          placeholder="Start date"
          [value]="toolbarStore.startDate()"
          (dateChange)="onStartDateChange($event.value)"
        />
        <input
          matEndDate
          i18n-placeholder
          placeholder="End date"
          [value]="toolbarStore.endDate()"
          (dateChange)="onEndDateChange($event.value)"
        />
      </mat-date-range-input>

      @if (toolbarStore.hasCustomDateRange() && !dateDisabled) {
        <button
          matSuffix
          matIconButton
          type="button"
          class="clear-date-btn"
          i18n-aria-label
          aria-label="Clear date range"
          i18n-matTooltip
          matTooltip="Clear date range"
          (click)="onClearDateRange($event)"
        >
          <mat-icon aria-hidden="true">close</mat-icon>
        </button>
      }

      <mat-datepicker-toggle matIconSuffix [for]="rangePicker" [disabled]="dateDisabled" />
      <mat-date-range-picker #rangePicker />
    </mat-form-field>

    @if (extraControls(); as controlsTpl) {
      <div class="chart-controls-area">
        <span class="toolbar-vertical-divider" aria-hidden="true"></span>
        <div
          class="extra-controls-group"
          role="group"
          i18n-aria-label
          aria-label="Visualization options"
        >
          <ng-container *ngTemplateOutlet="controlsTpl" />
        </div>
      </div>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VisFilterbarComponent {
  protected readonly toolbarStore = inject(VisToolbarStore);

  /** Optional chart-specific action template projected at the right end of the bar. */
  readonly extraControls = input<TemplateRef<unknown> | null>(null);

  /** Emitted when the user toggles a temporal grouping chip. */
  readonly timeGroupingChange = output<TimeGrouping>();

  /** Emitted when the user selects or clears the start date. */
  readonly startDateChange = output<Date | null>();

  /** Emitted when the user selects or clears the end date. */
  readonly endDateChange = output<Date | null>();

  /** Emitted when the user resets the custom date range. */
  readonly clearDateRange = output<void>();

  protected readonly cyclicGroupingChips = CYCLIC_GROUPING_CHIPS;
  protected readonly calendarGroupingChips = CALENDAR_GROUPING_CHIPS;

  /** Clears the custom date range in local state and notifies the host. */
  protected onClearDateRange(event: Event): void {
    event.stopPropagation();
    this.toolbarStore.clearDateRange();
    this.clearDateRange.emit();
  }

  /** Updates the start date in local state and notifies the host. */
  protected onStartDateChange(startDate: Date | null): void {
    this.toolbarStore.setStartDate(startDate);
    this.startDateChange.emit(startDate);
  }

  /** Updates the end date in local state and notifies the host. */
  protected onEndDateChange(endDate: Date | null): void {
    this.toolbarStore.setEndDate(endDate);
    this.endDateChange.emit(endDate);
  }

  /** Toggles a temporal grouping mode in local state and notifies the host. */
  protected onToggleTimeGrouping(grouping: Exclude<TimeGrouping, 'all'>): void {
    const next = this.toolbarStore.toggleTimeGrouping(grouping);
    if (next !== undefined) {
      this.timeGroupingChange.emit(next);
    }
  }
}
