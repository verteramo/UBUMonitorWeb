/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { IndexedLogEntry } from '@core/models/log-entry';
import { Module } from '@core/models/module';
import { Participant } from '@core/models/participant';
import { Section } from '@core/models/section';
import { CourseDataset, CourseService } from '@core/services/course.service';
import { signalStore, withComputed, withMethods, withProps } from '@ngrx/signals';
import { fnv1aHash } from '@shared/utils/string.util';
import { catchError, finalize, of } from 'rxjs';
import { SessionStore } from './session.store';

/**
 * Unique log component extracted from course activity logs.
 */
export type LogComponent = {
  id: number;
  name: string;
};

/**
 * Unique component-event pair extracted from course activity logs.
 */
export type LogEvent = {
  id: number;
  name: string;
  component: LogComponent;
};

/**
 * Default empty dataset state before course data is loaded.
 */
const initialState: CourseDataset = {
  participants: [],
  sections: [],
  logEntries: [],
  fetchedAt: Date.now(),
};

/**
 * Root signal store holding the active course dataset in memory (without client storage
 * persistence), $O(1)$ entity maps, derived domain indices, and backend cache synchronization.
 */
export const DatasetStore = signalStore(
  { providedIn: 'root' },

  withProps(() => {
    const sessionStore = inject(SessionStore);
    const courseService = inject(CourseService);
    const isRefreshing = signal(false);

    return {
      sessionStore,
      courseService,
      isRefreshing,

      /**
       * Reactive resource loading the aggregated course dataset in a single request
       * whenever `sessionStore.currentCourse` changes.
       */
      data: rxResource({
        defaultValue: initialState,
        params: sessionStore.currentCourse,
        stream: ({ params: course }) =>
          course &&
          courseService
            .getCourse(course.id)
            .pipe(catchError(() => of({ ...initialState, fetchedAt: Date.now() }))),
      }),
    };
  }),

  withComputed(({ data, isRefreshing }) => {
    /** Whether the course dataset is currently loading or evicting remote cache. */
    const isLoading = computed(() => isRefreshing() || data.isLoading());

    /** Timestamp (in milliseconds) when the active dataset was synchronized from Moodle. */
    const lastUpdatedAt = computed(() => data.value().fetchedAt);

    /** Single-pass indexing of participants, unique roles, and unique groups. */
    const participantIndex = computed<{
      participantMap: ReadonlyMap<number, Participant>;
      roles: string[];
      groups: string[];
    }>(() => {
      const participantMap = new Map<number, Participant>();
      const roleSet = new Set<string>();
      const groupSet = new Set<string>();

      for (const participant of data.value().participants) {
        participantMap.set(participant.id, participant);
        for (const role of participant.roles) {
          if (role) roleSet.add(role);
        }
        for (const group of participant.groups) {
          if (group) groupSet.add(group);
        }
      }

      return { participantMap, roles: [...roleSet], groups: [...groupSet] };
    });

    /**
     * Single-pass derivation of unique components, component-event pairs, and
     * enriched log entries indexed by deterministic 32-bit FNV-1a IDs.
     */
    const activityIndex = computed<{
      logEntries: readonly IndexedLogEntry[];
      componentMap: ReadonlyMap<number, LogComponent>;
      eventMap: ReadonlyMap<number, LogEvent>;
    }>(() => {
      const rawEntries = data.value().logEntries;
      const logEntries = new Array<IndexedLogEntry>(rawEntries.length);
      const componentMap = new Map<number, LogComponent>();
      const componentIdByName = new Map<string, number>();
      const eventMap = new Map<number, LogEvent>();
      const eventIdsByComponent = new Map<string, Map<string, number>>();

      for (let i = 0; i < rawEntries.length; i++) {
        const entry = rawEntries[i];

        let componentId = componentIdByName.get(entry.component);
        let component: LogComponent;

        if (componentId === undefined) {
          componentId = fnv1aHash(entry.component);
          component = { id: componentId, name: entry.component };
          componentMap.set(componentId, component);
          componentIdByName.set(entry.component, componentId);
        } else {
          component = componentMap.get(componentId)!;
        }

        let componentEventMap = eventIdsByComponent.get(entry.component);
        if (!componentEventMap) {
          componentEventMap = new Map<string, number>();
          eventIdsByComponent.set(entry.component, componentEventMap);
        }

        let eventId = componentEventMap.get(entry.event);
        if (eventId === undefined) {
          eventId = fnv1aHash(`${entry.component}\0${entry.event}`);
          eventMap.set(eventId, { id: eventId, component, name: entry.event });
          componentEventMap.set(entry.event, eventId);
        }

        logEntries[i] = { ...entry, componentId, eventId };
      }

      return { logEntries, componentMap, eventMap };
    });

    /** Single-pass indexing of sections, course modules, and unique module types. */
    const structureIndex = computed<{
      sectionMap: ReadonlyMap<number, Section>;
      moduleMap: ReadonlyMap<number, Module>;
      moduleTypes: string[];
    }>(() => {
      const sectionMap = new Map<number, Section>();
      const moduleMap = new Map<number, Module>();
      const typeSet = new Set<string>();

      for (const section of data.value().sections) {
        sectionMap.set(section.id, section);
        for (const module of section.modules) {
          moduleMap.set(module.id, module);
          if (module.type) typeSet.add(module.type);
        }
      }

      return { sectionMap, moduleMap, moduleTypes: [...typeSet] };
    });

    return {
      isLoading,
      lastUpdatedAt,
      /** Activity log entries enriched with deterministic component and event IDs. */
      logEntries: computed(() => activityIndex().logEntries),

      // Primary O(1) entity maps ordered by metric domains + participants
      /** Course participants indexed by participant ID. */
      participantMap: computed(() => participantIndex().participantMap),
      /** Unique log components derived from `logEntries`, indexed by FNV-1a ID. */
      componentMap: computed(() => activityIndex().componentMap),
      /** Unique component-event pairs derived from `logEntries`, indexed by FNV-1a ID. */
      eventMap: computed(() => activityIndex().eventMap),
      /** Course sections indexed by section ID. */
      sectionMap: computed(() => structureIndex().sectionMap),
      /** Course modules across all sections indexed by module ID. */
      moduleMap: computed(() => structureIndex().moduleMap),

      // Derived domain facets
      /** Unique list of participant roles. */
      roles: computed(() => participantIndex().roles),
      /** Unique list of participant groups. */
      groups: computed(() => participantIndex().groups),
      /** Unique list of module types. */
      moduleTypes: computed(() => structureIndex().moduleTypes),
    };
  }),

  withMethods(({ data, sessionStore, courseService, isRefreshing, isLoading }) => ({
    /**
     * Evicts the backend in-memory cache for the active course and reloads fresh
     * dataset resources from Moodle.
     */
    refresh(): void {
      const course = sessionStore.currentCourse();
      if (!course || isLoading()) return;

      isRefreshing.set(true);
      courseService
        .evictCourse(course.id)
        .pipe(
          finalize(() => {
            isRefreshing.set(false);
          }),
        )
        .subscribe({
          next: () => {
            data.reload();
          },
        });
    },
  })),
);
