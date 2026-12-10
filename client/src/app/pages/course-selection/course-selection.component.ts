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
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatRadioModule } from '@angular/material/radio';
import { MatSort, MatSortModule, Sort } from '@angular/material/sort';
import { MatTableDataSource, MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Router } from '@angular/router';
import { Course } from '@core/models/course';
import { SessionStore } from '@core/stores/session.store';
import { AboutDialogComponent } from '@shared/components/about-dialog.component';
import { AppearanceComponent } from '@shared/components/appearance.component';
import { AvatarComponent } from '@shared/components/avatar.component';
import { ExternalContentComponent } from '@shared/components/external-content.component';
import { PictureComponent } from '@shared/components/picture.component';
import { UserProfileDialogComponent } from '@shared/components/user-profile-dialog.component';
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
    AppearanceComponent,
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
  private readonly dialog = inject(MatDialog);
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
      this.dataSource.data = this.store.isLoading() ? [] : [...this.store.filteredCourses()];
    });
  }

  /** Announces active sort direction updates to screen readers. */
  protected onSortChange(sortState: Sort): void {
    const message = sortState.direction
      ? $localize`Sorted ${sortState.direction}ending`
      : $localize`Sorting cleared`;
    void this.liveAnnouncer.announce(message);
  }

  /** Resolves the temporal lifecycle status (`past`, `current`, or `future`) of a course. */
  protected getStatus(course: Course): CourseStatus {
    return this.store.courseStatuses().get(course.id) ?? getCourseStatus(course, Date.now());
  }

  /** Returns whether the detail drawer for the given course is currently expanded. */
  protected isExpanded(course: Course): boolean {
    return this.expandedCourseId() === course.id;
  }

  /** Toggles the expandable summary row for the given course. */
  protected onToggleExpand(course: Course): void {
    this.expandedCourseId.update((current) => (current === course.id ? null : course.id));
  }

  /** Selects the target course identifier in the store. */
  protected onSelectCourse(courseId: number): void {
    this.store.setCourseId(courseId);
  }

  /** Opens the application metadata and repository modal. */
  protected onOpenAbout(): void {
    this.dialog.open(AboutDialogComponent, {
      width: '520px',
      maxWidth: '95vw',
    });
  }

  /** Opens the authenticated user profile and Moodle site context modal. */
  protected onOpenProfile(): void {
    this.dialog.open(UserProfileDialogComponent, {
      data: this.session.currentUser(),
      width: '580px',
      maxWidth: '95vw',
    });
  }

  /** Evicts backend course caches and reloads the enrolled courses list. */
  protected onRefresh(): void {
    this.store.refresh();
  }

  /** Logs out the authenticated user and terminates the session. */
  protected onLogout(): void {
    this.session.logout();
  }

  /** Persists the selected course in session state and navigates to the course dashboard. */
  protected onSubmit(event: Event): void {
    event.preventDefault();
    const course = this.store.selectedCourse();
    if (!course || !this.store.canProceed()) return;

    this.session.setCourse(course);
    void this.router.navigate(['/dashboard']);
  }
}
