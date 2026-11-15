/*
 * Este fichero forma parte de UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Sort } from '@angular/material/sort';
import { Course } from '@core/models/course';
import { CourseService } from '@core/services/course.service';
import { signalStore, withComputed, withMethods, withProps } from '@ngrx/signals';

/**
 * Tipos de clasificación de cursos.
 */
export type CourseClassification = 'all' | 'starred' | 'inprogress' | 'future' | 'past' | 'custom';

/**
 * Mapa de clasificaciones disponibles para la interfaz.
 */
export const classifications = new Map<CourseClassification, string>([
  ['all', 'All'],
  ['starred', 'Starred'],
  ['inprogress', 'In progress'],
  ['future', 'Future'],
  ['past', 'Past'],
  ['custom', 'Custom dates'],
]);

/**
 * Estados posibles del curso.
 */
export type CourseStatus = 'current' | 'future' | 'past';

/**
 * Determina el estado temporal de un curso.
 */
export function getCourseStatus(course: Course, now: number): CourseStatus {
  if (course.isCompleted || (course.endDateTs != null && course.endDateTs < now)) {
    return 'past';
  }
  if (course.startDateTs != null && course.startDateTs > now) {
    return 'future';
  }
  return 'current';
}

/**
 * Tipo para el modelo del formulario.
 */
type CourseSelectionModel = {
  term: string;
  classification: CourseClassification;
  customStartDate: string | null;
  customEndDate: string | null;
  sort: Sort;
  courseId: number | null;
};

/**
 * Estado inicial del modelo del formulario.
 */
const initialModelState: CourseSelectionModel = {
  term: '',
  classification: 'all',
  customStartDate: null,
  customEndDate: null,
  sort: { active: '', direction: '' },
  courseId: null,
};

/**
 * Store de propiedades de estado del componente de selección de curso.
 */
export const CourseSelectionStore = signalStore(
  withProps((_, service = inject(CourseService)) => ({
    /**
     * Recurso con los cursos en su orden original de Moodle.
     */
    courses: rxResource({
      defaultValue: [],
      stream: () => service.getCourses(),
    }),

    /**
     * Modelo del formulario.
     */
    model: signal(initialModelState),
  })),
  withComputed(({ courses, model }) => ({
    /**
     * Curso seleccionado.
     */
    selectedCourse: computed(() => {
      const { courseId } = model();
      return courseId ? courses.value()?.find(({ id }) => id === courseId) : undefined;
    }),

    /**
     * Colección de cursos filtrados y ordenados.
     */
    filteredCourses: computed(() => {
      const currentCourses = courses.value() ?? [];
      const { term, classification, customStartDate, customEndDate, sort } = model();
      const search = term.trim().toLowerCase();
      const now = Math.floor(Date.now() / 1000);

      // 1. Filtrado por clasificación
      let filtered = currentCourses.filter((course) => {
        const status = getCourseStatus(course, now);
        switch (classification) {
          case 'starred':
            return course.isFavourite;
          case 'inprogress':
            return status === 'current';
          case 'future':
            return status === 'future';
          case 'past':
            return status === 'past';
          case 'custom': {
            const startLimit = customStartDate
              ? Math.floor(new Date(customStartDate).getTime() / 1000)
              : 0;
            const endLimit = customEndDate
              ? Math.floor(new Date(customEndDate).getTime() / 1000)
              : Number.MAX_SAFE_INTEGER;
            const courseStart = course.startDateTs ?? 0;
            return courseStart >= startLimit && courseStart <= endLimit;
          }
          case 'all':
          default:
            return true;
        }
      });

      // 2. Filtrado por término de búsqueda
      if (search) {
        filtered = filtered.filter((course) => {
          const courseName = course.name.toLowerCase();
          const categoryName = (course.category ?? '').toLowerCase();
          return courseName.includes(search) || categoryName.includes(search);
        });
      }

      // 3. Ordenación por columnas
      const { active, direction } = sort;
      if (active && direction) {
        filtered = [...filtered].sort((a, b) => {
          let valA: any = '';
          let valB: any = '';

          if (active === 'name') {
            valA = a.name;
            valB = b.name;
            return valA.localeCompare(valB) * (direction === 'asc' ? 1 : -1);
          } else if (active === 'category') {
            valA = a.category ?? '';
            valB = b.category ?? '';
            return valA.localeCompare(valB) * (direction === 'asc' ? 1 : -1);
          } else if (active === 'lastAccess') {
            valA = a.lastAccessTs ?? 0;
            valB = b.lastAccessTs ?? 0;
            return (valA - valB) * (direction === 'asc' ? 1 : -1);
          } else if (active === 'startDate') {
            valA = a.startDateTs ?? 0;
            valB = b.startDateTs ?? 0;
            return (valA - valB) * (direction === 'asc' ? 1 : -1);
          } else if (active === 'endDate') {
            valA = a.endDateTs ?? 0;
            valB = b.endDateTs ?? 0;
            return (valA - valB) * (direction === 'asc' ? 1 : -1);
          }

          return 0;
        });
      }

      return filtered;
    }),
  })),
  withMethods(({ courses, model }) => ({
    /**
     * Establece la clasificación seleccionada.
     */
    setClassification(classification: CourseClassification) {
      model.update((state) => ({ ...state, classification }));
    },

    /**
     * Establece la fecha de inicio personalizada.
     */
    setCustomStartDate(startDate: string | null) {
      model.update((state) => ({ ...state, customStartDate: startDate }));
    },

    /**
     * Establece la fecha de fin personalizada.
     */
    setCustomEndDate(endDate: string | null) {
      model.update((state) => ({ ...state, customEndDate: endDate }));
    },

    /**
     * Establece el estado de ordenación.
     */
    setSort(newSort: Sort) {
      model.update((state) => ({ ...state, sort: newSort }));
    },

    /**
     * Establece el ID del curso seleccionado.
     */
    setCourseId(id: number) {
      model.update((state) => ({ ...state, courseId: id }));
    },

    /**
     * Refresca la lista de cursos manteniendo el origen.
     */
    refresh(): void {
      courses.reload();
    },
  })),
);
