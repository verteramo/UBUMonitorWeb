/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { provideNativeDateAdapter } from '@angular/material/core';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatTooltipModule } from '@angular/material/tooltip';
import { CounterBadgeComponent } from '@shared/components/counter-badge.component';
import {
  CLASSIFICATION_OPTIONS,
  CourseClassification,
  CourseSelectionStore,
  classifications,
} from './course-selection.store';

/*********************************************************************
 * Course Filterbar Component
 ********************************************************************/

/**
 * Filter toolbar for the course selection view.
 */
@Component({
  selector: 'app-course-filterbar',
  imports: [
    FormField,
    MatButtonModule,
    MatDatepickerModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatTooltipModule,
    CounterBadgeComponent,
  ],
  providers: [provideNativeDateAdapter()],
  styles: `
    :host {
      display: block;
      flex-shrink: 0;
    }

    .filter-toolbar {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 7px 10px;
      background-color: var(--app-subbar-surface);
      border: 1px solid var(--app-card-border);
      border-radius: var(--app-radius-sm);

      ::ng-deep .mat-mdc-text-field-wrapper {
        background-color: var(--app-workspace-surface);
      }
    }

    .classification-chip {
      box-sizing: border-box;
      display: inline-flex;
      align-items: center;
      gap: 2px;
      height: 36px;
      padding: 3px;
      border-radius: var(--app-radius-sm);
      border: 1px solid var(--mat-sys-outline);
      background-color: var(--app-workspace-surface);
    }

    .chip-divider {
      width: 1px;
      height: 16px;
      margin-inline: 2px;
      flex-shrink: 0;
      background-color: var(--mat-sys-outline-variant);
    }

    .classification-toggle {
      box-sizing: border-box;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 28px;
      height: 28px;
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
        font-size: 17px;
        width: 17px;
        height: 17px;
        line-height: 17px;
      }

      &:hover {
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

    .search-field {
      flex: 1 1 auto;
      min-width: 160px;

      ::ng-deep .mat-mdc-form-field-icon-suffix {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        height: 36px;
      }

      .search-suffix-icon,
      .clear-search-btn {
        box-sizing: border-box;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 24px;
        height: 24px;
        padding: 0;
        line-height: 1;
        color: var(--mat-sys-on-surface-variant);

        mat-icon {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          font-size: 17px;
          width: 17px;
          height: 17px;
          line-height: 17px;
        }
      }

      .clear-search-btn {
        cursor: pointer;

        ::ng-deep .mat-mdc-button-touch-target {
          display: none;
        }
      }
    }

    .date-range-field {
      width: 248px;
      flex-shrink: 0;
      --mdc-icon-button-state-layer-size: 24px;
      --mat-icon-button-state-layer-size: 24px;
      --mdc-icon-button-icon-size: 17px;
      --mat-icon-button-icon-size: 17px;

      ::ng-deep .mat-mdc-form-field-icon-suffix {
        display: inline-flex;
        align-items: center;
        justify-content: flex-end;
        gap: 2px;
        height: 36px;
        padding-right: 4px;
      }

      ::ng-deep .mat-mdc-datepicker-toggle {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 24px;
        height: 24px;

        .mat-mdc-icon-button.mat-mdc-button-base {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 24px;
          height: 24px;
          min-width: 24px;
          min-height: 24px;
          padding: 0;
          color: var(--mat-sys-on-surface-variant);

          .mat-icon,
          mat-icon,
          svg,
          .mdc-button__icon {
            font-size: 17px !important;
            width: 17px !important;
            height: 17px !important;
            line-height: 17px !important;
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
        width: 24px;
        height: 24px;
        padding: 0;
        line-height: 1;
        color: var(--mat-sys-on-surface-variant);
        cursor: pointer;

        mat-icon {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          font-size: 17px;
          width: 17px;
          height: 17px;
          line-height: 17px;
        }

        &:hover {
          color: var(--mat-sys-on-surface);
        }

        ::ng-deep .mat-mdc-button-touch-target {
          display: none;
        }
      }
    }

    .toolbar-badge {
      --app-badge-border-color: var(--mat-sys-outline);
      --app-badge-bg: var(--app-workspace-surface);
      --app-badge-accent-color: var(--mat-sys-on-surface);
      color: var(--mat-sys-on-surface);

      ::ng-deep {
        span,
        mat-icon {
          color: var(--mat-sys-on-surface) !important;
        }

        mat-icon,
        svg {
          font-size: 17px !important;
          width: 17px !important;
          height: 17px !important;
          line-height: 17px !important;
        }
      }
    }
  `,
  template: `
    <div class="filter-toolbar">
      <div
        class="app-icon-group classification-chip"
        role="group"
        i18n-aria-label="@@courseSelection.filterBy"
        aria-label="Filter by"
      >
        @for (option of classificationOptions; track option) {
          @let isActive = isClassificationActive(option);
          <button
            type="button"
            class="classification-toggle"
            [class.active]="isActive"
            [attr.aria-pressed]="isActive"
            [matTooltip]="classifications.get(option) ?? ''"
            [attr.aria-label]="classifications.get(option) ?? ''"
            (click)="onToggleClassification(option)"
          >
            <mat-icon aria-hidden="true">{{ classificationIcons[option] }}</mat-icon>
          </button>

          @if (option === 'favourites') {
            <span class="chip-divider" aria-hidden="true"></span>
          }
        }
      </div>

      <mat-form-field
        appearance="outline"
        subscriptSizing="dynamic"
        class="app-compact-field search-field"
      >
        <input matInput i18n-placeholder="@@courseSelection.filterCourses" placeholder="Filter courses..." [formField]="form.term" />
        @if (store.model().term) {
          <button
            matSuffix
            matIconButton
            type="button"
            class="clear-search-btn"
            i18n-aria-label="@@common.clearSearch"
            aria-label="Clear search"
            (click)="onClearTerm()"
          >
            <mat-icon aria-hidden="true">close</mat-icon>
          </button>
        } @else {
          <span matSuffix class="search-suffix-icon" aria-hidden="true">
            <mat-icon aria-hidden="true">search</mat-icon>
          </span>
        }
      </mat-form-field>

      @let hasDates = Boolean(store.model().startDate || store.model().endDate);
      <mat-form-field
        appearance="outline"
        subscriptSizing="dynamic"
        class="app-compact-field date-range-field"
        i18n-aria-label="@@common.dateRange"
        aria-label="Date range"
      >
        <mat-date-range-input
          [rangePicker]="rangePicker"
          [min]="store.dateBounds().min"
          [max]="store.dateBounds().max"
        >
          <input
            matStartDate
            i18n-placeholder="@@common.startDate"
            placeholder="Start date"
            [value]="store.model().startDate"
            (dateChange)="onStartDateChange($event.value)"
          />
          <input
            matEndDate
            i18n-placeholder="@@common.endDate"
            placeholder="End date"
            [value]="store.model().endDate"
            (dateChange)="onEndDateChange($event.value)"
          />
        </mat-date-range-input>
        @if (hasDates) {
          <button
            matSuffix
            matIconButton
            type="button"
            class="clear-date-btn"
            i18n-aria-label="@@common.clearDateRange"
            aria-label="Clear date range"
            (click)="onClearDateRange($event)"
          >
            <mat-icon aria-hidden="true">close</mat-icon>
          </button>
        }
        <mat-datepicker-toggle matIconSuffix [for]="rangePicker" />
        <mat-date-range-picker #rangePicker />
      </mat-form-field>

      <app-counter-badge
        class="toolbar-badge"
        [value]="store.filteredCourses().length"
        [total]="store.courses.value().length"
        [icon]="store.hasActiveFilters() ? 'filter_alt' : 'filter_alt_off'"
        [width]="82"
        [height]="36"
        [fontSize]="11.5"
        i18n-aria-label="@@courseSelection.matchingCourses"
        aria-label="Matching courses"
      />
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CourseFilterbarComponent {
  protected readonly store = inject(CourseSelectionStore);

  protected readonly Boolean = Boolean;
  protected readonly form = form(this.store.model);
  protected readonly classificationOptions = CLASSIFICATION_OPTIONS;
  protected readonly classifications = classifications;

  protected readonly classificationIcons: Readonly<Record<CourseClassification, string>> = {
    favourites: 'star',
    current: 'play_circle',
    future: 'schedule',
    past: 'history',
  };

  /**
   * Checks whether a classification filter is currently active.
   *
   * @param classification Classification option to check.
   * @returns `true` if active; otherwise `false`.
   */
  protected isClassificationActive(classification: CourseClassification): boolean {
    return this.store.model().classifications.includes(classification);
  }

  /**
   * Toggles a classification filter option.
   *
   * @param classification Classification option to toggle.
   */
  protected onToggleClassification(classification: CourseClassification): void {
    this.store.toggleClassification(classification);
  }

  /**
   * Updates the start date filter boundary.
   *
   * @param startDate Selected start date, or `null` to clear.
   */
  protected onStartDateChange(startDate: Date | null): void {
    this.store.setStartDate(startDate);
  }

  /**
   * Updates the end date filter boundary.
   *
   * @param endDate Selected end date, or `null` to clear.
   */
  protected onEndDateChange(endDate: Date | null): void {
    this.store.setEndDate(endDate);
  }

  /**
   * Clears both start and end date filter boundaries.
   *
   * @param event Click event to stop propagation to the datepicker toggle.
   */
  protected onClearDateRange(event: Event): void {
    event.stopPropagation();
    this.store.setStartDate(null);
    this.store.setEndDate(null);
  }

  /**
   * Clears the search term filter.
   */
  protected onClearTerm(): void {
    this.store.clearTerm();
  }
}
