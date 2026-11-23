/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { computed, effect, inject, linkedSignal, untracked } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Sort } from '@angular/material/sort';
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

/**
 * Available toggleable course classification filter keys.
 */
export type CourseClassification = 'favourites' | 'current' | 'future' | 'past';

/**
 * Ordered list of toggleable course classification options.
 */
export const CLASSIFICATION_OPTIONS: readonly CourseClassification[] = [
  'favourites',
  'current',
  'future',
  'past',
];

/**
 * Display labels mapped to each {@link CourseClassification} filter option.
 */
export const classifications: ReadonlyMap<CourseClassification, string> = new Map([
  ['favourites', 'Favourites'],
  ['current', 'Current'],
  ['future', 'Future'],
  ['past', 'Past'],
]);

/**
 * Temporal lifecycle status of a Moodle course.
 */
export type CourseStatus = 'current' | 'future' | 'past';

/**
 * JSON-serializable persisted state managed by `withState` and synced via `withStorage`.
 * Dates are stored as Unix timestamps in seconds (`number | null`), matching Moodle's native format.
 */
export type CourseSelectionPersistedState = {
  term: string;
  startDateTs: number | null;
  endDateTs: number | null;
  isFavouritesOnly: boolean;
  courseId: number | null;
};

/**
 * Form and table filter state model for course selection using native `Date` instances.
 */
export type CourseSelectionModel = {
  term: string;
  classifications: CourseClassification[];
  startDate: Date | null;
  endDate: Date | null;
  sort: Sort;
  courseId: number | null;
};

/**
 * Default initial persisted state.
 */
const initialPersistedState: CourseSelectionPersistedState = {
  term: '',
  startDateTs: null,
  endDateTs: null,
  isFavouritesOnly: false,
  courseId: null,
};

/**
 * Column comparator functions keyed by table column identifier.
 */
const columnComparators: Readonly<Record<string, (a: Course, b: Course) => number>> = {
  name: (a, b) => a.name.localeCompare(b.name),
  category: (a, b) => (a.category ?? '').localeCompare(b.category ?? ''),
  lastAccess: (a, b) => (a.lastAccessTs ?? 0) - (b.lastAccessTs ?? 0),
  startDate: (a, b) => (a.startDateTs ?? 0) - (b.startDateTs ?? 0),
  endDate: (a, b) => (a.endDateTs ?? 0) - (b.endDateTs ?? 0),
};

// =============================================================================
// Pure Helpers
// =============================================================================

/**
 * Determines the temporal status (`past`, `future`, or `current`) of a course.
 *
 * @param course Course entity to evaluate.
 * @param nowTs Reference Unix timestamp in seconds (defaults to current time).
 * @returns Derived temporal status.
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

/**
 * Normalizes a `Date` to local start of day (`00:00:00`) and returns its Unix timestamp in seconds.
 *
 * @param date Source date instance.
 * @returns Unix timestamp in seconds, or `null` if invalid.
 */
const toStartOfDayTs = (date: Date | null): number | null => {
  if (!date || Number.isNaN(date.getTime())) return null;
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0);
  return Math.floor(start.getTime() / 1000);
};

/**
 * Normalizes a `Date` to local end of day (`23:59:59`) and returns its Unix timestamp in seconds.
 *
 * @param date Source date instance.
 * @returns Unix timestamp in seconds, or `null` if invalid.
 */
const toEndOfDayTs = (date: Date | null): number | null => {
  if (!date || Number.isNaN(date.getTime())) return null;
  const end = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59, 0);
  return Math.floor(end.getTime() / 1000);
};

/**
 * Converts a Unix timestamp in seconds to a local `Date` instance.
 *
 * @param ts Unix timestamp in seconds.
 * @returns Local `Date` instance, or `null` if unset.
 */
const fromUnixTs = (ts: number | null): Date | null => {
  if (ts == null || Number.isNaN(ts)) return null;
  return new Date(ts * 1000);
};

/**
 * Derives active classifications from `isFavouritesOnly`, `startDateTs`, and `endDateTs`.
 *
 * @param isFavouritesOnly Whether only favourite courses are filtered.
 * @param startDateTs Inclusive lower bound Unix timestamp in seconds.
 * @param endDateTs Inclusive upper bound Unix timestamp in seconds.
 * @param referenceDate Reference date used to compute today's start/end Unix timestamps.
 * @returns Active classification keys.
 */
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

/**
 * Builds the Unix timestamp range corresponding to a temporal classification preset.
 *
 * @param temporal Target temporal classification, or `null` to clear dates.
 * @param referenceDate Reference date used to compute today's start/end Unix timestamps.
 * @returns Persisted `startDateTs` and `endDateTs` values in Unix seconds.
 */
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

/**
 * Evaluates whether a course satisfies the active Unix timestamp bounds and temporal classifications.
 *
 * @param course Course entity to evaluate.
 * @param startDateTs Inclusive start bound in Unix seconds, or `null`.
 * @param endDateTs Inclusive end bound in Unix seconds, or `null`.
 * @param activeClassifications Active classification filters.
 * @returns `true` if the course matches the active date criteria.
 */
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

export const CourseSelectionStore = signalStore(
  withState<CourseSelectionPersistedState>(initialPersistedState),
  withStorage(sessionStorage, STORAGE_KEY),
  withProps((store, courseService = inject(CourseService)) => {
    const courses = rxResource({
      defaultValue: [],
      stream: () => courseService.getCourses(),
    });

    const sort = linkedSignal<Sort>(() => ({ active: '', direction: '' }));

    /**
     * WritableSignal view over the persisted store state exposing `Date | null` for Material Datepicker
     * and remaining compatible with Signal Forms `form(store.model)`.
     */
    const model = linkedSignal<CourseSelectionModel>(() => ({
      term: store.term(),
      classifications: deriveClassifications(
        store.isFavouritesOnly(),
        store.startDateTs(),
        store.endDateTs(),
      ),
      startDate: fromUnixTs(store.startDateTs()),
      endDate: fromUnixTs(store.endDateTs()),
      sort: sort(),
      courseId: store.courseId(),
    }));

    return {
      courses,
      sort,
      model,
    };
  }),
  withComputed((store) => {
    const filteredCourses = computed(() => {
      const { term, classifications: activeClassifications, sort } = store.model();
      const search = term.trim().toLowerCase();
      const startDateTs = store.startDateTs();
      const endDateTs = store.endDateTs();

      let result = store.courses.value().filter((course) => {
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

      const comparator = sort.direction ? columnComparators[sort.active] : undefined;
      if (comparator) {
        const factor = sort.direction === 'asc' ? 1 : -1;
        result = [...result].sort((a, b) => comparator(a, b) * factor);
      }

      return result;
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
    /** Clears the active search term. */
    clearTerm(): void {
      patchState(store, { term: '' });
    },

    /**
     * Toggles a classification filter (`favourites`, `current`, `future`, or `past`).
     *
     * @param classification Target classification key.
     */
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

    /**
     * Updates the inclusive lower date bound as a start-of-day Unix timestamp in seconds.
     *
     * @param startDate Selected start date or `null`.
     */
    setStartDate(startDate: Date | null): void {
      patchState(store, { startDateTs: toStartOfDayTs(startDate) });
    },

    /**
     * Updates the inclusive upper date bound as an end-of-day Unix timestamp in seconds.
     *
     * @param endDate Selected end date or `null`.
     */
    setEndDate(endDate: Date | null): void {
      patchState(store, { endDateTs: toEndOfDayTs(endDate) });
    },

    /**
     * Updates the active table sort configuration.
     *
     * @param sort Material sort state.
     */
    setSort(sort: Sort): void {
      store.sort.set(sort);
    },

    /**
     * Updates the selected course identifier.
     *
     * @param courseId Selected course ID or `null`.
     */
    setCourseId(courseId: number | null): void {
      patchState(store, { courseId });
    },

    /** Reloads the enrolled courses list from the backend service. */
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
