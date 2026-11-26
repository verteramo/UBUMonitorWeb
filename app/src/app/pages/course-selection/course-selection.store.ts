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
import {
  patchState,
  signalStore,
  withComputed,
  withHooks,
  withMethods,
  withProps,
  withState,
} from '@ngrx/signals';

// =============================================================================
// Domain Types & Constants
// =============================================================================

const STORAGE_KEY = 'course-selection';

/** Supported course filter classification categories. */
export type CourseClassification = 'favourites' | 'current' | 'future' | 'past';

/** Ordered list of classification filter options rendered in the toolbar. */
export const CLASSIFICATION_OPTIONS: readonly CourseClassification[] = [
  'favourites',
  'current',
  'future',
  'past',
];

/** Human-readable display labels mapped by classification key. */
export const classifications: ReadonlyMap<CourseClassification, string> = new Map([
  ['favourites', 'Favourites'],
  ['current', 'Current'],
  ['future', 'Future'],
  ['past', 'Past'],
]);

/** Temporal lifecycle status derived from a course's start/end dates and completion flag. */
export type CourseStatus = 'current' | 'future' | 'past';

/** Serialized store slice persisted in `sessionStorage`. */
export type CourseSelectionPersistedState = {
  term: string;
  startDateTs: number | null;
  endDateTs: number | null;
  isFavouritesOnly: boolean;
  courseId: number | null;
};

/** Reactive form model synchronized with {@link CourseSelectionPersistedState}. */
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
  courseId: null,
};

// =============================================================================
// Pure Helpers
// =============================================================================

/**
 * Formats a `Date` instance using `Intl.DateTimeFormat` for a given locale.
 *
 * @param date Date object to format, or `null`/`undefined`.
 * @param locale BCP 47 / Angular locale identifier.
 * @param options Formatting options passed to `Intl.DateTimeFormat`.
 * @returns Formatted date string, or `''` if the date is missing or invalid.
 */
export function formatDateForLocale(
  date: Date | null | undefined,
  locale: string,
  options: Intl.DateTimeFormatOptions = { dateStyle: 'short' },
): string {
  if (!date || Number.isNaN(date.getTime())) {
    return '';
  }

  return new Intl.DateTimeFormat(locale, options).format(date);
}

/**
 * Computes the temporal status (`past`, `current`, or `future`) of a course
 * relative to a given Unix timestamp in seconds.
 *
 * @param course Course record to evaluate.
 * @param nowTs Reference Unix timestamp in seconds (defaults to current time).
 * @returns Computed {@link CourseStatus}.
 */
export function getCourseStatus(
  course: Course,
  nowTs: number = Math.floor(Date.now() / 1000),
): CourseStatus {
  if (course.isCompleted || (course.endDateTs != null && course.endDateTs < nowTs)) {
    return 'past';
  }
  if (course.startDateTs != null && course.startDateTs > nowTs) {
    return 'future';
  }
  return 'current';
}

const toStartOfDayTs = (date: Date | null): number | null => {
  if (!date || Number.isNaN(date.getTime())) return null;
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0);
  return Math.floor(start.getTime() / 1000);
};

const toEndOfDayTs = (date: Date | null): number | null => {
  if (!date || Number.isNaN(date.getTime())) return null;
  const end = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59, 0);
  return Math.floor(end.getTime() / 1000);
};

const fromUnixTs = (ts: number | null): Date | null => {
  if (ts == null || Number.isNaN(ts)) return null;
  return new Date(ts * 1000);
};

const deriveClassifications = (
  isFavouritesOnly: boolean,
  startDateTs: number | null,
  endDateTs: number | null,
  referenceDate: Date = new Date(),
): CourseClassification[] => {
  const todayStartTs = toStartOfDayTs(referenceDate)!;
  const todayEndTs = toEndOfDayTs(referenceDate)!;
  let derivedTemporal: CourseClassification | null = null;

  if (startDateTs === todayStartTs && endDateTs === todayEndTs) {
    derivedTemporal = 'current';
  } else if (startDateTs === todayStartTs && endDateTs == null) {
    derivedTemporal = 'future';
  } else if (startDateTs == null && endDateTs === todayEndTs) {
    derivedTemporal = 'past';
  } else if (startDateTs != null && endDateTs == null) {
    derivedTemporal = startDateTs > todayEndTs ? 'future' : 'current';
  } else if (startDateTs == null && endDateTs != null) {
    derivedTemporal = endDateTs <= todayEndTs ? 'past' : 'current';
  } else if (startDateTs != null && endDateTs != null) {
    if (startDateTs > todayEndTs) {
      derivedTemporal = 'future';
    } else if (endDateTs < todayStartTs) {
      derivedTemporal = 'past';
    } else {
      derivedTemporal = 'current';
    }
  }

  const next: CourseClassification[] = [];
  if (isFavouritesOnly) next.push('favourites');
  if (derivedTemporal) next.push(derivedTemporal);
  return next;
};

const getDateRangeForTemporal = (
  temporal: Exclude<CourseClassification, 'favourites'> | null,
  referenceDate: Date = new Date(),
): Pick<CourseSelectionPersistedState, 'startDateTs' | 'endDateTs'> => {
  switch (temporal) {
    case 'current':
      return {
        startDateTs: toStartOfDayTs(referenceDate),
        endDateTs: toEndOfDayTs(referenceDate),
      };
    case 'future':
      return {
        startDateTs: toStartOfDayTs(referenceDate),
        endDateTs: null,
      };
    case 'past':
      return {
        startDateTs: null,
        endDateTs: toEndOfDayTs(referenceDate),
      };
    default:
      return {
        startDateTs: null,
        endDateTs: null,
      };
  }
};

const matchesDateRange = (
  course: Course,
  startDateTs: number | null,
  endDateTs: number | null,
  activeClassifications: CourseClassification[],
): boolean => {
  if (startDateTs == null && endDateTs == null) return true;

  const courseStart = course.startDateTs;
  const courseEnd = course.endDateTs;

  if (activeClassifications.includes('current')) {
    if (course.isCompleted) return false;
    if (startDateTs != null && courseStart != null && courseStart > startDateTs) return false;
    if (endDateTs != null && courseEnd != null && courseEnd < endDateTs) return false;
    return true;
  }

  if (activeClassifications.includes('future')) {
    if (course.isCompleted) return false;
    if (startDateTs != null && (courseStart == null || courseStart < startDateTs)) return false;
    if (endDateTs != null && (courseStart == null || courseStart > endDateTs)) return false;
    return true;
  }

  if (activeClassifications.includes('past')) {
    if (endDateTs != null) {
      const isPastByEnd = courseEnd != null && courseEnd <= endDateTs;
      if (!course.isCompleted && !isPastByEnd) return false;
    }
    if (startDateTs != null) {
      const effectiveDate = courseEnd ?? courseStart;
      if (effectiveDate == null || effectiveDate < startDateTs) return false;
    }
    return true;
  }

  if (startDateTs != null) {
    const effectiveEnd = courseEnd ?? Number.MAX_SAFE_INTEGER;
    if (effectiveEnd < startDateTs) return false;
  }

  if (endDateTs != null) {
    const effectiveStart = courseStart ?? 0;
    if (effectiveStart > endDateTs) return false;
  }

  return true;
};

// =============================================================================
// Course Selection Store
// =============================================================================

/**
 * Component-scoped SignalStore managing enrolled courses fetching, multi-criteria
 * filtering, selection state, and `sessionStorage` persistence across reloads.
 */
export const CourseSelectionStore = signalStore(
  withState<CourseSelectionPersistedState>(initialPersistedState),
  withStorage(sessionStorage, STORAGE_KEY, { clearOnDestroy: true }),
  withProps((store, courseService = inject(CourseService)) => {
    const courses = rxResource({
      defaultValue: [],
      stream: () => courseService.getCourses(),
    });

    const model = linkedSignal<CourseSelectionModel>(() => ({
      term: store.term(),
      classifications: deriveClassifications(
        store.isFavouritesOnly(),
        store.startDateTs(),
        store.endDateTs(),
      ),
      startDate: fromUnixTs(store.startDateTs()),
      endDate: fromUnixTs(store.endDateTs()),
      courseId: store.courseId(),
    }));

    return {
      courses,
      model,
    };
  }),
  withComputed((store) => {
    const filteredCourses = computed(() => {
      const { term, classifications: activeClassifications } = store.model();
      const search = term.trim().toLowerCase();
      const startDateTs = store.startDateTs();
      const endDateTs = store.endDateTs();

      return store.courses.value().filter((course) => {
        if (search) {
          const matchesName = course.name.toLowerCase().includes(search);
          const matchesCategory = (course.category ?? '').toLowerCase().includes(search);
          if (!matchesName && !matchesCategory) return false;
        }

        if (activeClassifications.includes('favourites') && !course.isFavourite) {
          return false;
        }

        return matchesDateRange(course, startDateTs, endDateTs, activeClassifications);
      });
    });

    const selectedCourse = computed(() => {
      const courseId = store.courseId();
      if (courseId == null) return undefined;
      return filteredCourses().find(({ id }) => id === courseId);
    });

    return {
      filteredCourses,

      hasActiveFilters: computed(() => {
        const { term, classifications: activeClassifications } = store.model();
        return Boolean(
          term.trim() ||
          activeClassifications.length > 0 ||
          store.startDateTs() != null ||
          store.endDateTs() != null,
        );
      }),

      selectedCourse,

      canProceed: computed(() => Boolean(selectedCourse())),
    };
  }),
  withMethods((store) => ({
    /** Resets the search text filter to an empty string. */
    clearTerm(): void {
      patchState(store, { term: '' });
    },

    /** Toggles a classification chip filter (favourites or temporal preset). */
    toggleClassification(classification: CourseClassification): void {
      if (classification === 'favourites') {
        patchState(store, { isFavouritesOnly: !store.isFavouritesOnly() });
        return;
      }

      const currentClassifications = store.model().classifications;
      const isAlreadyActive = currentClassifications.includes(classification);
      const nextTemporal = isAlreadyActive ? null : classification;

      patchState(store, getDateRangeForTemporal(nextTemporal));
    },

    /** Sets the inclusive lower-bound start date filter. */
    setStartDate(startDate: Date | null): void {
      patchState(store, { startDateTs: toStartOfDayTs(startDate) });
    },

    /** Sets the inclusive upper-bound end date filter. */
    setEndDate(endDate: Date | null): void {
      patchState(store, { endDateTs: toEndOfDayTs(endDate) });
    },

    /** Sets the active course identifier selected by the user. */
    setCourseId(courseId: number | null): void {
      patchState(store, { courseId });
    },

    /** Triggers a fresh reload of the enrolled courses resource. */
    refresh(): void {
      store.courses.reload();
    },
  })),
  withHooks((store) => ({
    onInit() {
      effect(() => {
        const nextTerm = store.model().term;
        if (nextTerm !== untracked(store.term)) {
          patchState(store, { term: nextTerm });
        }
      });
    },
  })),
);
