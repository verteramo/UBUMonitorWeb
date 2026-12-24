/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { computed, effect, inject, linkedSignal, untracked } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Course } from '@core/models/course';
import { CourseService } from '@core/services/course.service';
import { withStorage } from '@core/stores/features/storage.feature';
import { SessionStore } from '@core/stores/session.store';
import {
  patchState,
  signalStore,
  withComputed,
  withHooks,
  withMethods,
  withProps,
  withState,
} from '@ngrx/signals';
import { dateToBoundaryMs, secondsToMs } from '@shared/utils/date.util';
import { catchError, finalize, of } from 'rxjs';

/*********************************************************************
 * Domain Types & Constants
 ********************************************************************/

const COURSE_SELECTION_STORAGE_KEY = 'course-selection';

/**
 * Supported course classification filter categories.
 */
export type CourseClassification = 'favourites' | 'current' | 'future' | 'past';

/**
 * Ordered classification filter options rendered in the toolbar.
 */
export const CLASSIFICATION_OPTIONS: readonly CourseClassification[] = [
  'favourites',
  'current',
  'future',
  'past',
];

/**
 * Display labels mapped by classification key.
 */
export const classifications: ReadonlyMap<CourseClassification, string> = new Map([
  ['favourites', 'Favourites'],
  ['current', 'Current'],
  ['future', 'Future'],
  ['past', 'Past'],
]);

/**
 * Temporal lifecycle status of a course.
 */
export type CourseStatus = 'current' | 'future' | 'past';

/**
 * Course selection state persisted in `sessionStorage` across page reloads.
 * `startDateTs` and `endDateTs` represent filter bounds in Unix milliseconds.
 */
export type CourseSelectionPersistedState = {
  term: string;
  startDateTs: number | null;
  endDateTs: number | null;
  isFavouritesOnly: boolean;
  temporalFilter: CourseStatus | null;
  courseId: number | null;
  expandedCourseId: number | null;
};

/**
 * Full internal state of {@link CourseSelectionStore}, combining persisted UI state
 * with transient request flags.
 */
type CourseSelectionState = CourseSelectionPersistedState & {
  isEvicting: boolean;
};

/**
 * Reactive form model synchronized with {@link CourseSelectionPersistedState}.
 */
export type CourseSelectionModel = {
  term: string;
  classifications: CourseClassification[];
  startDate: Date | null;
  endDate: Date | null;
  courseId: number | null;
};

const initialPersistedState: CourseSelectionPersistedState = {
  term: '',
  startDateTs: null,
  endDateTs: null,
  isFavouritesOnly: false,
  temporalFilter: null,
  courseId: null,
  expandedCourseId: null,
};

const initialState: CourseSelectionState = {
  ...initialPersistedState,
  isEvicting: false,
};

const PERSISTED_KEYS: readonly (keyof CourseSelectionState)[] = [
  'term',
  'startDateTs',
  'endDateTs',
  'isFavouritesOnly',
  'temporalFilter',
  'courseId',
  'expandedCourseId',
];

/*********************************************************************
 * Pure Helpers
 ********************************************************************/

/**
 * Converts a nullable Unix timestamp in milliseconds to a valid {@link Date} instance.
 *
 * @param ms Unix timestamp in milliseconds.
 * @returns Resolved {@link Date}, or `null` when missing or invalid.
 */
const toValidDate = (ms: number | null | undefined): Date | null => {
  if (ms == null || !Number.isFinite(ms)) return null;
  const date = new Date(ms);
  return Number.isNaN(date.getTime()) ? null : date;
};

/**
 * Converts a nullable {@link Date} to its local day boundary Unix timestamp in milliseconds.
 *
 * @param date Target date.
 * @param boundary Day boundary (`'start'` or `'end'`).
 * @returns Boundary Unix timestamp in milliseconds, or `null` when invalid.
 */
const toValidBoundaryMs = (date: Date | null, boundary: 'start' | 'end'): number | null => {
  if (!date || Number.isNaN(date.getTime())) return null;
  return dateToBoundaryMs(date, boundary);
};

/**
 * Computes the temporal status (`'past'`, `'current'`, or `'future'`) of a course.
 *
 * @param course Course entity to evaluate (with `startDateTs` and `endDateTs` in Unix seconds).
 * @param nowMs Reference current time in Unix milliseconds.
 * @returns Resolved {@link CourseStatus}.
 */
export function getCourseStatus(course: Course, nowMs: number): CourseStatus {
  const endMs = course.endDateTs != null ? secondsToMs(course.endDateTs) : null;
  if (course.isCompleted || (endMs != null && endMs < nowMs)) {
    return 'past';
  }

  const startMs = course.startDateTs != null ? secondsToMs(course.startDateTs) : null;
  if (startMs != null && startMs > nowMs) {
    return 'future';
  }

  return 'current';
}

/**
 * Builds the list of active classification filter keys from persisted flags.
 *
 * @param isFavouritesOnly Whether only favourite courses are included.
 * @param temporalFilter Active temporal status filter, if any.
 * @returns Active {@link CourseClassification} keys.
 */
const buildActiveClassifications = (
  isFavouritesOnly: boolean,
  temporalFilter: CourseStatus | null,
): CourseClassification[] => {
  const next: CourseClassification[] = [];
  if (isFavouritesOnly) next.push('favourites');
  if (temporalFilter) next.push(temporalFilter);
  return next;
};

/**
 * Checks whether a course falls within the inclusive `[startDateMs, endDateMs]` filter bounds.
 *
 * @param course Course entity to check (with `startDateTs` and `endDateTs` in Unix seconds).
 * @param startDateMs Inclusive lower-bound Unix timestamp in milliseconds.
 * @param endDateMs Inclusive upper-bound Unix timestamp in milliseconds.
 * @returns `true` if the course matches the date range; otherwise `false`.
 */
const matchesDateRange = (
  course: Course,
  startDateMs: number | null,
  endDateMs: number | null,
): boolean => {
  const courseStartMs = course.startDateTs != null ? secondsToMs(course.startDateTs) : null;
  const courseEndMs = course.endDateTs != null ? secondsToMs(course.endDateTs) : null;

  if (startDateMs != null) {
    if (courseStartMs == null || courseStartMs < startDateMs) {
      return false;
    }
  }

  if (endDateMs != null) {
    const referenceMs = courseEndMs ?? courseStartMs;
    if (referenceMs == null || referenceMs > endDateMs) {
      return false;
    }
  }

  return true;
};

/*********************************************************************
 * Course Selection Store
 ********************************************************************/

/**
 * Component-scoped signal store managing enrolled courses fetching, multi-criteria
 * filtering, course selection, and ephemeral `sessionStorage` persistence across reloads.
 */
export const CourseSelectionStore = signalStore(
  withState<CourseSelectionState>(initialState),

  withStorage<CourseSelectionState>(sessionStorage, COURSE_SELECTION_STORAGE_KEY, {
    clearOnDestroy: true,
    pick: PERSISTED_KEYS,
  }),

  /****************************************************************************
   * Dependencies & Resource Hydration
   ********************************************/
  withProps((store) => {
    const courseService = inject(CourseService);
    const sessionStore = inject(SessionStore);

    const courses = rxResource({
      defaultValue: [],
      stream: () => courseService.getCourses().pipe(catchError(() => of([]))),
    });

    const model = linkedSignal<CourseSelectionModel>(() => ({
      term: store.term(),
      classifications: buildActiveClassifications(store.isFavouritesOnly(), store.temporalFilter()),
      startDate: toValidDate(store.startDateTs()),
      endDate: toValidDate(store.endDateTs()),
      courseId: store.courseId(),
    }));

    return {
      courseService,
      sessionStore,
      courses,
      model,
    };
  }),

  /****************************************************************************
   * Derived State (Filtering, Bounds & Selection)
   ********************************************/
  withComputed((store) => {
    /** Whether enrolled courses are currently loading or evicting remote cache. */
    const isLoading = computed(() => store.isEvicting() || store.courses.isLoading());

    /** Precomputed temporal status map indexed by course ID. */
    const courseStatuses = computed<ReadonlyMap<number, CourseStatus>>(() => {
      const nowMs = Date.now();
      const map = new Map<number, CourseStatus>();
      for (const course of store.courses.value()) {
        map.set(course.id, getCourseStatus(course, nowMs));
      }
      return map;
    });

    /** Courses matching classification and search term filters. */
    const classificationFilteredCourses = computed(() => {
      const search = store.model().term.trim().toLowerCase();
      const isFavouritesOnly = store.isFavouritesOnly();
      const temporalFilter = store.temporalFilter();
      const statuses = courseStatuses();
      const nowMs = Date.now();

      return store.courses.value().filter((course) => {
        if (isFavouritesOnly && !course.isFavourite) {
          return false;
        }

        if (
          temporalFilter &&
          (statuses.get(course.id) ?? getCourseStatus(course, nowMs)) !== temporalFilter
        ) {
          return false;
        }

        if (search) {
          const matchesName = course.name.toLowerCase().includes(search);
          const matchesCategory = (course.category ?? '').toLowerCase().includes(search);
          if (!matchesName && !matchesCategory) return false;
        }

        return true;
      });
    });

    /** Minimum start date and maximum end date across {@link classificationFilteredCourses}. */
    const dateBounds = computed<{ min: Date | null; max: Date | null }>(() => {
      let minMs: number | null = null;
      let maxMs: number | null = null;

      for (const course of classificationFilteredCourses()) {
        if (course.startDateTs != null) {
          const startMs = secondsToMs(course.startDateTs);
          if (minMs === null || startMs < minMs) {
            minMs = startMs;
          }
        }
        if (course.endDateTs != null) {
          const endMs = secondsToMs(course.endDateTs);
          if (maxMs === null || endMs > maxMs) {
            maxMs = endMs;
          }
        }
      }

      return {
        min: toValidDate(minMs),
        max: toValidDate(maxMs),
      };
    });

    /** Courses matching all active classification, search, and date range filters. */
    const filteredCourses = computed(() => {
      const startDateMs = store.startDateTs();
      const endDateMs = store.endDateTs();
      const base = classificationFilteredCourses();

      if (startDateMs == null && endDateMs == null) {
        return base;
      }

      return base.filter((course) => matchesDateRange(course, startDateMs, endDateMs));
    });

    /** Currently selected course within {@link filteredCourses}, or `undefined`. */
    const selectedCourse = computed(() => {
      const courseId = store.courseId();
      if (courseId == null) return undefined;
      return filteredCourses().find(({ id }) => id === courseId);
    });

    return {
      isLoading,
      courseStatuses,
      dateBounds,
      filteredCourses,

      /** Whether any search, classification, or date range filter is active. */
      hasActiveFilters: computed(() =>
        Boolean(
          store.model().term.trim() ||
          store.isFavouritesOnly() ||
          store.temporalFilter() != null ||
          store.startDateTs() != null ||
          store.endDateTs() != null,
        ),
      ),

      selectedCourse,

      /** Whether a valid course is selected and ready to proceed to the dashboard. */
      canProceed: computed(() => Boolean(selectedCourse())),
    };
  }),

  /****************************************************************************
   * Store Operations
   ********************************************/
  withMethods((store) => ({
    /**
     * Clears the search term filter.
     */
    clearTerm(): void {
      patchState(store, { term: '' });
    },

    /**
     * Toggles a classification filter option (favourites or temporal lifecycle status).
     *
     * @param classification Classification option to toggle.
     */
    toggleClassification(classification: CourseClassification): void {
      if (classification === 'favourites') {
        patchState(store, { isFavouritesOnly: !store.isFavouritesOnly() });
        return;
      }

      const nextTemporal = store.temporalFilter() === classification ? null : classification;
      patchState(store, { temporalFilter: nextTemporal });
    },

    /**
     * Sets the inclusive lower-bound start date filter.
     *
     * @param startDate Start date boundary, or `null` to clear.
     */
    setStartDate(startDate: Date | null): void {
      patchState(store, { startDateTs: toValidBoundaryMs(startDate, 'start') });
    },

    /**
     * Sets the inclusive upper-bound end date filter.
     *
     * @param endDate End date boundary, or `null` to clear.
     */
    setEndDate(endDate: Date | null): void {
      patchState(store, { endDateTs: toValidBoundaryMs(endDate, 'end') });
    },

    /**
     * Sets the selected course identifier.
     *
     * @param courseId Target course identifier, or `null` to clear.
     */
    setCourseId(courseId: number | null): void {
      patchState(store, { courseId });
    },

    /**
     * Toggles the expandable detail drawer for a given course identifier.
     *
     * @param courseId Target course identifier.
     */
    toggleExpandedCourse(courseId: number): void {
      patchState(store, {
        expandedCourseId: store.expandedCourseId() === courseId ? null : courseId,
      });
    },

    /**
     * Evicts all cached courses and datasets for the current user on the backend
     * and reloads the enrolled courses list from Moodle.
     */
    refresh(): void {
      if (store.isLoading()) return;

      patchState(store, { isEvicting: true });
      store.courseService
        .evictCourses()
        .pipe(finalize(() => patchState(store, { isEvicting: false })))
        .subscribe({
          next: () => {
            store.courses.reload();
          },
        });
    },

    /**
     * Clears ephemeral course-selection storage, commits the chosen course to {@link SessionStore},
     * and navigates to the dashboard view.
     */
    confirmSelection(): void {
      const course = store.selectedCourse();
      if (!course || !store.canProceed()) return;

      store.clearStorage();
      store.sessionStore.setCourse(course);
    },

    /**
     * Optimistically toggles the favourite flag for a course and persists the change in Moodle.
     * Reverts the local state if the backend request fails.
     *
     * @param course Course entity to toggle.
     */
    toggleFavourite(course: Course): void {
      const nextFavourite = !course.isFavourite;

      store.courses.update((courses) =>
        courses.map((item) =>
          item.id === course.id ? { ...item, isFavourite: nextFavourite } : item,
        ),
      );

      store.courseService.setFavourite(course.id, nextFavourite).subscribe({
        error: () => {
          store.courses.update((courses) =>
            courses.map((item) =>
              item.id === course.id ? { ...item, isFavourite: !nextFavourite } : item,
            ),
          );
        },
      });
    },
  })),

  /****************************************************************************
   * Lifecycle Hooks
   ********************************************/
  withHooks((store) => ({
    onInit(): void {
      effect(() => {
        const nextTerm = store.model().term;
        if (nextTerm !== untracked(store.term)) {
          patchState(store, { term: nextTerm });
        }
      });
    },
  })),
);
