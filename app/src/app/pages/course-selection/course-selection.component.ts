/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { LiveAnnouncer } from '@angular/cdk/a11y';
import {
  ChangeDetectionStrategy,
  Component,
  LOCALE_ID,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import {
  DateAdapter,
  MAT_DATE_LOCALE,
  NativeDateAdapter,
  provideNativeDateAdapter,
} from '@angular/material/core';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatRadioModule } from '@angular/material/radio';
import { MatSelectModule } from '@angular/material/select';
import { MatSort, MatSortModule, Sort } from '@angular/material/sort';
import { MatTableDataSource, MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Router } from '@angular/router';
import { Course } from '@core/models/course';
import { TimeAgoPipe } from '@core/pipes/time-ago.pipe';
import { UnixTimestampPipe } from '@core/pipes/unix-timestamp.pipe';
import { SessionStore } from '@core/stores/session.store';
import { AvatarComponent } from '@shared/components/avatar.component';
import { BadgeComponent } from '@shared/components/badge.component';
import { ExternalContentComponent } from '@shared/components/external-content.component';
import { PictureComponent } from '@shared/components/picture.component';
import { StylingComponent } from '@shared/components/styling.component';
import {
  CLASSIFICATION_OPTIONS,
  CourseClassification,
  CourseSelectionStore,
  CourseStatus,
  classifications,
  formatDateForLocale,
  getCourseStatus,
} from './course-selection.store';

/**
 * Native `DateAdapter` subclass formatting dates via `Intl.DateTimeFormat`
 * so datepicker inputs match the active application locale.
 */
class LocaleNativeDateAdapter extends NativeDateAdapter {
  /**
   * Formats a `Date` using the adapter's configured locale and display style.
   *
   * @param date Date instance to format.
   * @param displayFormat Angular Material format key (`'input'` or `'display'`).
   * @returns Locale-formatted date string.
   */
  override format(date: Date, displayFormat: unknown): string {
    if (!this.isValid(date)) {
      return '';
    }

    const options: Intl.DateTimeFormatOptions =
      displayFormat === 'input' ? { dateStyle: 'short' } : { dateStyle: 'medium' };

    return formatDateForLocale(date, this.locale, options);
  }
}

/**
 * Course selection view allowing users to filter enrolled Moodle courses,
 * inspect expandable course previews, and enter the selected course dashboard.
 */
@Component({
  selector: 'app-course-selection',
  imports: [
    FormField,
    MatButtonModule,
    MatDatepickerModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressSpinnerModule,
    MatRadioModule,
    MatSelectModule,
    MatSortModule,
    MatTableModule,
    MatTooltipModule,
    StylingComponent,
    AvatarComponent,
    PictureComponent,
    ExternalContentComponent,
    BadgeComponent,
    TimeAgoPipe,
    UnixTimestampPipe,
  ],
  providers: [
    CourseSelectionStore,
    provideNativeDateAdapter(),
    {
      provide: MAT_DATE_LOCALE,
      useFactory: () => inject(LOCALE_ID),
    },
    {
      provide: DateAdapter,
      useClass: LocaleNativeDateAdapter,
      deps: [MAT_DATE_LOCALE],
    },
  ],
  templateUrl: './course-selection.component.html',
  styleUrl: './course-selection.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CourseSelectionComponent {
  private readonly liveAnnouncer = inject(LiveAnnouncer);
  private readonly router = inject(Router);
  private readonly locale = inject(LOCALE_ID);

  protected readonly session = inject(SessionStore);
  protected readonly store = inject(CourseSelectionStore);

  private readonly sort = viewChild(MatSort);

  protected readonly form = form(this.store.model);
  protected readonly dataSource = new MatTableDataSource<Course>([]);

  protected readonly classificationOptions = CLASSIFICATION_OPTIONS;
  protected readonly classifications = classifications;

  /** `Intl.DateTimeFormatOptions` for rendering course start and end dates without time. */
  protected readonly courseDateFormat: Intl.DateTimeFormatOptions = { dateStyle: 'medium' };

  /** Material icon names associated with each course classification filter. */
  protected readonly classificationIcons: Readonly<Record<CourseClassification, string>> = {
    favourites: 'star',
    current: 'play_circle',
    future: 'schedule',
    past: 'history',
  };

  /** Ordered column identifiers rendered in the courses table. */
  protected readonly columns: readonly string[] = [
    'select',
    'favourite',
    'name',
    'category',
    'lastAccess',
    'startDate',
    'endDate',
    'expand',
  ];

  protected readonly expandedCourseId = signal<number | null>(null);
  protected readonly selectedSnapshotId = signal<string | null>(null);

  /** Identity function enabling DOM node reuse in `mat-table[recycleRows]`. */
  protected readonly trackByCourseId = (_index: number, course: Course): number => course.id;

  constructor() {
    this.dataSource.sortingDataAccessor = (course: Course, column: string): string | number => {
      switch (column) {
        case 'name':
          return course.name.toLowerCase();
        case 'category':
          return (course.category ?? '').toLowerCase();
        case 'lastAccess':
          return course.lastAccessTs ?? 0;
        case 'startDate':
          return course.startDateTs ?? 0;
        case 'endDate':
          return course.endDateTs ?? 0;
        default:
          return '';
      }
    };

    effect(() => {
      const sort = this.sort();
      if (sort) {
        this.dataSource.sort = sort;
      }
    });

    effect(() => {
      this.dataSource.data = this.store.courses.isLoading()
        ? []
        : [...this.store.filteredCourses()];
    });
  }

  /**
   * Formats a filter `Date` using the active `LOCALE_ID` for display and tooltips.
   *
   * @param date Selected filter date.
   * @returns Locale-formatted date string, or `''` if unset.
   */
  protected formatFilterDate(date: Date | null): string {
    return formatDateForLocale(date, this.locale, { dateStyle: 'medium' });
  }

  /**
   * Announces sort state changes to assistive technologies.
   *
   * @param sortState Active Material sort column and direction.
   */
  protected onSortChange(sortState: Sort): void {
    const message = sortState.direction
      ? $localize`Sorted ${sortState.direction}ending`
      : $localize`Sorting cleared`;
    void this.liveAnnouncer.announce(message);
  }

  /**
   * Returns whether a course classification filter is currently active.
   *
   * @param classification Target classification filter option.
   * @returns `true` if active in the current filter model.
   */
  protected isClassificationActive(classification: CourseClassification): boolean {
    return this.store.model().classifications.includes(classification);
  }

  /**
   * Computes the temporal status (`past`, `current`, or `future`) of a course.
   *
   * @param course Course record to evaluate.
   * @returns Temporal status of the course.
   */
  protected getStatus(course: Course): CourseStatus {
    return getCourseStatus(course);
  }

  /**
   * Checks whether the expandable detail row for a given course is currently open.
   *
   * @param course Course record to check.
   * @returns `true` if the course row is expanded.
   */
  protected isExpanded(course: Course): boolean {
    return this.expandedCourseId() === course.id;
  }

  /**
   * Toggles the expanded detail row for the specified course.
   *
   * @param course Course whose detail row should be toggled.
   */
  protected onToggleExpand(course: Course): void {
    this.expandedCourseId.update((current) => (current === course.id ? null : course.id));
  }

  /**
   * Toggles a classification filter on or off.
   *
   * @param classification Classification filter to toggle.
   */
  protected onToggleClassification(classification: CourseClassification): void {
    this.store.toggleClassification(classification);
  }

  /**
   * Updates the lower-bound start date filter.
   *
   * @param startDate Selected start date, or `null` to clear.
   */
  protected onStartDateChange(startDate: Date | null): void {
    this.store.setStartDate(startDate);
  }

  /**
   * Updates the upper-bound end date filter.
   *
   * @param endDate Selected end date, or `null` to clear.
   */
  protected onEndDateChange(endDate: Date | null): void {
    this.store.setEndDate(endDate);
  }

  /**
   * Clears the text search filter term.
   */
  protected onClearTerm(): void {
    this.store.clearTerm();
  }

  /**
   * Selects a course by its identifier.
   *
   * @param courseId Moodle course identifier.
   */
  protected onSelectCourse(courseId: number): void {
    this.store.setCourseId(courseId);
  }

  /**
   * Reloads the user's enrolled courses list from the backend.
   */
  protected onRefresh(): void {
    this.store.refresh();
  }

  /**
   * Ends the current user session and returns to the authentication flow.
   */
  protected onLogout(): void {
    this.session.logout();
  }

  /**
   * Updates the active snapshot selection identifier.
   *
   * @param snapshotId Selected snapshot identifier, or `null` for live data.
   */
  protected onSnapshotChange(snapshotId: string | null): void {
    this.selectedSnapshotId.set(snapshotId);
  }

  /**
   * Persists the selected course in the session store and navigates to the dashboard.
   *
   * @param event Form submission event.
   */
  protected onSubmit(event: Event): void {
    event.preventDefault();
    const course = this.store.selectedCourse();
    if (!course || !this.store.canProceed()) return;

    this.session.setCourse(course);
    void this.router.navigate(['/dashboard']);
  }
}
