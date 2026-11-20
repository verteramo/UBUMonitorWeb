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

const STORAGE_KEY = 'ubumonitor.course-selection.v2';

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
 * Dates are stored as local midnight timestamps in milliseconds (`number | null`).
 */
export type CourseSelectionPersistedState = {
  term: string;
  startDateMs: number | null;
  endDateMs: number | null;
  favouritesOnly: boolean;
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
  startDateMs: null,
  endDateMs: null,
  favouritesOnly: false,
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
 */
export function getCourseStatus(
  course: Course,
  now: number = Math.floor(Date.now() / 1000),
): CourseStatus {
  if (course.isCompleted || (course.endDateTs != null && course.endDateTs < now)) {
    return 'past';
  }
  if (course.startDateTs != null && course.startDateTs > now) {
    return 'future';
  }
  return 'current';
}

/**
 * Normalizes a `Date` to local midnight (`00:00:00.000`) and returns its epoch timestamp in ms.
 */
const toStartOfDayMs = (date: Date | null): number | null => {
  if (!date || Number.isNaN(date.getTime())) return null;
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0).getTime();
};

/**
 * Converts a local midnight timestamp in milliseconds to a `Date` instance.
 */
const fromStartOfDayMs = (ms: number | null): Date | null => {
  if (ms == null || Number.isNaN(ms)) return null;
  return new Date(ms);
};

/**
 * Converts a local midnight timestamp in milliseconds to Unix seconds (start or end of day).
 */
const toUnixSeconds = (ms: number | null, endOfDay = false): number | undefined => {
  if (ms == null) return undefined;
  const date = new Date(ms);
  if (Number.isNaN(date.getTime())) return undefined;
  if (endOfDay) {
    date.setHours(23, 59, 59, 999);
  }
  return Math.floor(date.getTime() / 1000);
};

/**
 * Derives active classifications from `favouritesOnly`, `startDateMs`, and `endDateMs`.
 */
const deriveClassifications = (
  favouritesOnly: boolean,
  startDateMs: number | null,
  endDateMs: number | null,
  todayMs: number = toStartOfDayMs(new Date())!,
): CourseClassification[] => {
  let derivedTemporal: CourseClassification | null = null;

  if (startDateMs === todayMs && endDateMs === todayMs) {
    derivedTemporal = 'current';
  } else if (startDateMs === todayMs && endDateMs == null) {
    derivedTemporal = 'future';
  } else if (startDateMs == null && endDateMs === todayMs) {
    derivedTemporal = 'past';
  } else if (startDateMs != null && endDateMs == null) {
    derivedTemporal = startDateMs > todayMs ? 'future' : 'current';
  } else if (startDateMs == null && endDateMs != null) {
    derivedTemporal = endDateMs <= todayMs ? 'past' : 'current';
  } else if (startDateMs != null && endDateMs != null) {
    if (startDateMs > todayMs) {
      derivedTemporal = 'future';
    } else if (endDateMs < todayMs) {
      derivedTemporal = 'past';
    } else {
      derivedTemporal = 'current';
    }
  }

  const next: CourseClassification[] = [];
  if (favouritesOnly) next.push('favourites');
  if (derivedTemporal) next.push(derivedTemporal);
  return next;
};

const getDateRangeForTemporal = (
  temporal: Exclude<CourseClassification, 'favourites'> | null,
  todayMs: number = toStartOfDayMs(new Date())!,
): Pick<CourseSelectionPersistedState, 'startDateMs' | 'endDateMs'> => {
  switch (temporal) {
    case 'current':
      return { startDateMs: todayMs, endDateMs: todayMs };
    case 'future':
      return { startDateMs: todayMs, endDateMs: null };
    case 'past':
      return { startDateMs: null, endDateMs: todayMs };
    default:
      return { startDateMs: null, endDateMs: null };
  }
};

const matchesDateRange = (
  course: Course,
  rangeStart: number | undefined,
  rangeEnd: number | undefined,
  activeClassifications: CourseClassification[],
): boolean => {
  if (rangeStart == null && rangeEnd == null) return true;

  const courseStart = course.startDateTs;
  const courseEnd = course.endDateTs;

  if (activeClassifications.includes('current')) {
    if (course.isCompleted) return false;
    if (rangeStart != null && courseStart != null && courseStart > rangeStart) return false;
    if (rangeEnd != null && courseEnd != null && courseEnd < rangeEnd) return false;
    return true;
  }

  if (activeClassifications.includes('future')) {
    if (course.isCompleted) return false;
    if (rangeStart != null && (courseStart == null || courseStart < rangeStart)) return false;
    if (rangeEnd != null && (courseStart == null || courseStart > rangeEnd)) return false;
    return true;
  }

  if (activeClassifications.includes('past')) {
    if (rangeEnd != null) {
      const isPastByEnd = courseEnd != null && courseEnd <= rangeEnd;
      if (!course.isCompleted && !isPastByEnd) return false;
    }
    if (rangeStart != null) {
      const effectiveDate = courseEnd ?? courseStart;
      if (effectiveDate == null || effectiveDate < rangeStart) return false;
    }
    return true;
  }

  if (rangeStart != null) {
    const effectiveEnd = courseEnd ?? Number.MAX_SAFE_INTEGER;
    if (effectiveEnd < rangeStart) return false;
  }

  if (rangeEnd != null) {
    const effectiveStart = courseStart ?? 0;
    if (effectiveStart > rangeEnd) return false;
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
        store.favouritesOnly(),
        store.startDateMs(),
        store.endDateMs(),
      ),
      startDate: fromStartOfDayMs(store.startDateMs()),
      endDate: fromStartOfDayMs(store.endDateMs()),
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
      const rangeStart = toUnixSeconds(store.startDateMs(), false);
      const rangeEnd = toUnixSeconds(store.endDateMs(), true);

      let result = store.courses.value().filter((course) => {
        if (search) {
          const matchesName = course.name.toLowerCase().includes(search);
          const matchesCategory = (course.category ?? '').toLowerCase().includes(search);
          if (!matchesName && !matchesCategory) return false;
        }

        if (activeClassifications.includes('favourites') && !course.isFavourite) {
          return false;
        }

        return matchesDateRange(course, rangeStart, rangeEnd, activeClassifications);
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
          store.startDateMs() != null ||
          store.endDateMs() != null,
        );
      }),

      selectedCourse,

      canProceed: computed(() => Boolean(selectedCourse())),
    };
  }),
  withMethods((store) => ({
    clearTerm(): void {
      patchState(store, { term: '' });
    },

    toggleClassification(classification: CourseClassification): void {
      if (classification === 'favourites') {
        patchState(store, { favouritesOnly: !store.favouritesOnly() });
        return;
      }

      const currentClassifications = store.model().classifications;
      const isAlreadyActive = currentClassifications.includes(classification);
      const nextTemporal = isAlreadyActive ? null : classification;

      patchState(store, getDateRangeForTemporal(nextTemporal));
    },

    setStartDate(startDate: Date | null): void {
      patchState(store, { startDateMs: toStartOfDayMs(startDate) });
    },

    setEndDate(endDate: Date | null): void {
      patchState(store, { endDateMs: toStartOfDayMs(endDate) });
    },

    setSort(sort: Sort): void {
      store.sort.set(sort);
    },

    setCourseId(courseId: number | null): void {
      patchState(store, { courseId });
    },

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
