/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { provideNativeDateAdapter } from '@angular/material/core';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatRadioModule } from '@angular/material/radio';
import { MatSelectModule } from '@angular/material/select';
import { MatSortModule, Sort } from '@angular/material/sort';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Router } from '@angular/router';
import { Course } from '@core/models/course';
import { TimeAgoPipe } from '@core/pipes/time-ago.pipe';
import { SessionStore } from '@core/stores/session.store';
import { AvatarComponent } from '@shared/components/avatar.component';
import { BadgeComponent } from '@shared/components/badge.component';
import { StylingComponent } from '@shared/components/styling.component';
import {
  CLASSIFICATION_OPTIONS,
  CourseClassification,
  CourseSelectionStore,
  CourseStatus,
  classifications,
  getCourseStatus,
} from './course-selection.store';

/**
 * Page component allowing the authenticated user to filter, sort, and select
 * an enrolled course before navigating to the monitoring dashboard.
 */
@Component({
  selector: 'app-course-selection',
  imports: [
    DatePipe,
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
    BadgeComponent,
    TimeAgoPipe,
  ],
  providers: [CourseSelectionStore, provideNativeDateAdapter()],
  templateUrl: './course-selection.component.html',
  styleUrl: './course-selection.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CourseSelectionComponent {
  /** Session state store holding the authenticated user and active course context. */
  protected readonly session = inject(SessionStore);

  /** Component-scoped store managing course filters, sorting, and selection. */
  protected readonly store = inject(CourseSelectionStore);

  /** Angular router used to navigate into the dashboard once a course is confirmed. */
  private readonly router = inject(Router);

  /** Reactive form model bound to the course filter criteria. */
  protected readonly form = form(this.store.model);

  /** Ordered list of available temporal/favourite classification filters. */
  protected readonly classificationOptions = CLASSIFICATION_OPTIONS;

  /** Human-readable labels for each course classification option. */
  protected readonly classifications = classifications;

  /** Material icon names mapped to each course classification option. */
  protected readonly classificationIcons: Readonly<Record<CourseClassification, string>> = {
    favourites: 'star',
    current: 'play_circle',
    future: 'schedule',
    past: 'history',
  };

  /** Column definitions displayed in the courses table. */
  protected readonly columns: readonly string[] = [
    'select',
    'favourite',
    'name',
    'category',
    'lastAccess',
    'startDate',
    'endDate',
  ];

  /** Identifier of the selected saved snapshot, or `null` when using live Moodle data. */
  protected readonly selectedSnapshotId = signal<string | null>(null);

  /**
   * Checks whether a given classification filter is currently active.
   *
   * @param classification Classification key to check.
   * @returns `true` if active in the current filter model.
   */
  protected isClassificationActive(classification: CourseClassification): boolean {
    return this.store.model().classifications.includes(classification);
  }

  /**
   * Computes the temporal status (`past`, `current`, or `future`) for a course.
   *
   * @param course Course entity to evaluate.
   * @returns Derived temporal course status.
   */
  protected getStatus(course: Course): CourseStatus {
    return getCourseStatus(course);
  }

  /**
   * Toggles a classification filter pill in the store.
   *
   * @param classification Classification key to toggle.
   */
  protected onToggleClassification(classification: CourseClassification): void {
    this.store.toggleClassification(classification);
  }

  /**
   * Updates the start date filter in the store.
   *
   * @param startDate Selected start date or `null`.
   */
  protected onStartDateChange(startDate: Date | null): void {
    this.store.setStartDate(startDate);
  }

  /**
   * Updates the end date filter in the store.
   *
   * @param endDate Selected end date or `null`.
   */
  protected onEndDateChange(endDate: Date | null): void {
    this.store.setEndDate(endDate);
  }

  /**
   * Updates the active table column sort state.
   *
   * @param sort Material sort state.
   */
  protected onSortChange(sort: Sort): void {
    this.store.setSort(sort);
  }

  /**
   * Clears the active course search filter term.
   */
  protected onClearTerm(): void {
    this.store.clearTerm();
  }

  /**
   * Selects an enrolled course by its identifier.
   *
   * @param courseId Identifier of the selected course.
   */
  protected onSelectCourse(courseId: number): void {
    this.store.setCourseId(courseId);
  }

  /**
   * Reloads the enrolled courses list from the backend service.
   */
  protected onRefresh(): void {
    this.store.refresh();
  }

  /**
   * Logs out the current user session.
   */
  protected onLogout(): void {
    this.session.logout();
  }

  /**
   * Updates the selected saved snapshot identifier.
   *
   * @param snapshotId Identifier of the snapshot, or `null`.
   */
  protected onSnapshotChange(snapshotId: string | null): void {
    this.selectedSnapshotId.set(snapshotId);
  }

  /**
   * Persists the selected course in the session store and opens the dashboard view.
   *
   * @param event Form submit event.
   */
  protected onSubmit(event: Event): void {
    event.preventDefault();
    const course = this.store.selectedCourse();
    if (!course || !this.store.canProceed()) return;

    this.session.setCourse(course);
    void this.router.navigate(['/dashboard']);
  }
}
