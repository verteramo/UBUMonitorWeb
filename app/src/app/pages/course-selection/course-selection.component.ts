/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { LiveAnnouncer } from '@angular/cdk/a11y';
import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatRadioModule } from '@angular/material/radio';
import { MatSort, MatSortModule, Sort } from '@angular/material/sort';
import { MatTableDataSource, MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Router } from '@angular/router';
import { Course } from '@core/models/course';
import { SessionStore } from '@core/stores/session.store';
import { AvatarComponent } from '@shared/components/avatar.component';
import { ExternalContentComponent } from '@shared/components/external-content.component';
import { PictureComponent } from '@shared/components/picture.component';
import { StylingComponent } from '@shared/components/styling.component';
import { SecondsPipe } from '@shared/pipes/seconds.pipe';
import { CourseFilterbarComponent } from './course-filterbar.component';
import { CourseFooterComponent } from './course-footer.component';
import { CourseSelectionStore, CourseStatus, getCourseStatus } from './course-selection.store';

/*********************************************************************
 * Course Selection Component
 ********************************************************************/

/**
 * Course selection view allowing users to filter enrolled courses, inspect expandable
 * summaries, and navigate to the selected course dashboard.
 */
@Component({
  selector: 'app-course-selection',
  imports: [
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
    MatRadioModule,
    MatSortModule,
    MatTableModule,
    MatTooltipModule,
    StylingComponent,
    AvatarComponent,
    PictureComponent,
    ExternalContentComponent,
    SecondsPipe,
    CourseFilterbarComponent,
    CourseFooterComponent,
  ],
  providers: [CourseSelectionStore],
  templateUrl: './course-selection.component.html',
  styleUrl: './course-selection.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CourseSelectionComponent {
  private readonly liveAnnouncer = inject(LiveAnnouncer);
  private readonly router = inject(Router);

  protected readonly session = inject(SessionStore);
  protected readonly store = inject(CourseSelectionStore);

  private readonly sort = viewChild(MatSort);

  protected readonly dataSource = new MatTableDataSource<Course>([]);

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

  /** Configures table sorting accessor and synchronizes sort and filtered courses with the data source. */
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
   * Announces table sort direction changes to assistive technologies.
   *
   * @param sortState Active column and direction reported by `MatSort`.
   */
  protected onSortChange(sortState: Sort): void {
    const message = sortState.direction
      ? $localize`Sorted ${sortState.direction}ending`
      : $localize`Sorting cleared`;
    void this.liveAnnouncer.announce(message);
  }

  /**
   * Resolves the temporal lifecycle status of a course.
   *
   * @param course Course entity to evaluate.
   * @returns Computed {@link CourseStatus} (`'past'`, `'current'`, or `'future'`).
   */
  protected getStatus(course: Course): CourseStatus {
    return this.store.courseStatuses().get(course.id) ?? getCourseStatus(course, Date.now());
  }

  /**
   * Checks whether a course detail row is currently expanded.
   *
   * @param course Course entity to check.
   * @returns `true` if expanded; otherwise `false`.
   */
  protected isExpanded(course: Course): boolean {
    return this.expandedCourseId() === course.id;
  }

  /**
   * Toggles the expandable detail row for a course.
   *
   * @param course Course entity to expand or collapse.
   */
  protected onToggleExpand(course: Course): void {
    this.expandedCourseId.update((current) => (current === course.id ? null : course.id));
  }

  /**
   * Selects a course by its identifier.
   *
   * @param courseId Target course identifier.
   */
  protected onSelectCourse(courseId: number): void {
    this.store.setCourseId(courseId);
  }

  /**
   * Reloads the enrolled courses list.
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
   * Confirms the selected course and navigates to the dashboard view.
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
