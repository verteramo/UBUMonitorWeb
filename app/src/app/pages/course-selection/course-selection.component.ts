/*
 * Este fichero forma parte de UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { DatePipe } from '@angular/common';
import { Component, computed, inject, linkedSignal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { form, FormField } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatRadioModule } from '@angular/material/radio';
import { MatSelectModule } from '@angular/material/select';
import { MatSortModule } from '@angular/material/sort';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Course } from '@core/models/course';
import { TimeAgoPipe } from '@core/pipes/time-ago.pipe';
import { SessionStore } from '@core/stores/session.store';
import { AppearanceToggleComponent } from '@shared/components/appearance-toggle.component';
import { ProgressSpinnerComponent } from '@shared/components/progress-spinner.component';
import { classifications, CourseSelectionStore, getCourseStatus } from './course-selection.store';

export interface CourseSnapshot {
  id: string;
  label: string;
  createdAt: string;
}

type CourseWithSnapshots = Course & {
  snapshots?: CourseSnapshot[];
};

/**
 * Componente de selección de cursos.
 */
@Component({
  selector: 'app-course-selection',
  standalone: true,
  imports: [
    FormsModule,
    DatePipe,
    MatButtonModule,
    MatInputModule,
    MatProgressSpinnerModule,
    MatRadioModule,
    MatSelectModule,
    MatTableModule,
    MatSortModule,
    MatIconModule,
    MatTooltipModule,
    ProgressSpinnerComponent,
    TimeAgoPipe,
    FormField,
    AppearanceToggleComponent,
  ],
  providers: [CourseSelectionStore],
  templateUrl: './course-selection.component.html',
  styleUrl: './course-selection.component.scss',
})
export class CourseSelectionComponent {
  protected readonly store = inject(CourseSelectionStore);
  protected readonly session = inject(SessionStore);
  protected readonly columns = [
    'select',
    'favorite',
    'name',
    'category',
    'lastAccess',
    'startDate',
    'endDate',
  ];
  protected readonly classifications = classifications;

  protected readonly form = form(this.store.model);

  protected readonly availableSnapshots = computed<CourseSnapshot[]>(() => {
    const course = this.store.selectedCourse() as CourseWithSnapshots | null;
    return course?.snapshots ?? [];
  });

  protected readonly selectedSnapshotId = linkedSignal<number | null, string | null>({
    source: () => this.store.selectedCourse()?.id ?? null,
    computation: () => null,
  });

  protected getSnapshots(course: Course): CourseSnapshot[] {
    return (course as CourseWithSnapshots).snapshots ?? [];
  }

  protected getSavedTooltip(count: number): string {
    return count === 1
      ? $localize`1 saved state available`
      : $localize`${count} saved states available`;
  }

  protected getStatus(course: Course): string {
    return getCourseStatus(course, Math.floor(Date.now() / 1000));
  }

  protected onSubmit(e: Event): void {
    e.preventDefault();
    const selectedCourse = this.store.selectedCourse();

    if (selectedCourse) {
      // TODO: pasar también this.selectedSnapshotId() cuando se conecte el endpoint de guardados
      this.session.setCourse(selectedCourse);
    }
  }
}
