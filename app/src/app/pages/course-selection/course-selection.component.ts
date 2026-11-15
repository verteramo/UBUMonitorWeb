/*
 * Este fichero forma parte de UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { DatePipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { form, FormField } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatRadioModule } from '@angular/material/radio';
import { MatSelectModule } from '@angular/material/select';
import { MatSortModule } from '@angular/material/sort';
import { MatTableModule } from '@angular/material/table';
import { Course } from '@core/models/course';
import { TimeAgoPipe } from '@core/pipes/time-ago.pipe';
import { SessionStore } from '@core/stores/session.store';
import { ProgressSpinnerComponent } from '@shared/components/progress-spinner.component';
import { ThemeToggleComponent } from '@shared/components/theme-toggle.component';
import { classifications, CourseSelectionStore, getCourseStatus } from './course-selection.store';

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
    MatCheckboxModule,
    MatInputModule,
    MatProgressSpinnerModule,
    MatRadioModule,
    MatSelectModule,
    MatTableModule,
    MatSortModule,
    MatIconModule,
    ThemeToggleComponent,
    ProgressSpinnerComponent,
    TimeAgoPipe,
    FormField,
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

  protected getStatus(course: Course): string {
    return getCourseStatus(course, Math.floor(Date.now() / 1000));
  }

  protected onSubmit(e: Event) {
    const selectedCourse = this.store.selectedCourse();

    if (selectedCourse) {
      this.session.setCourse(selectedCourse);
    }
  }
}
