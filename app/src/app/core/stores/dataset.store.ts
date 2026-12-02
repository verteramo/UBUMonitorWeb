/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { IndexedLogRecord, LogRecord } from '@core/models/log-record';
import { Module } from '@core/models/module';
import { Participant } from '@core/models/participant';
import { Section } from '@core/models/section';
import { CourseService } from '@core/services/course.service';
import {
  patchState,
  signalStore,
  withComputed,
  withMethods,
  withProps,
  withState,
} from '@ngrx/signals';
import { fnv1aHash } from '@shared/utils/string.util';
import { catchError, finalize, forkJoin, of, tap } from 'rxjs';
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
 * Raw dataset state fetched for the active course.
 */
export type DatasetState = {
  participants: Participant[];
  sections: Section[];
  logRecords: LogRecord[];
};

/**
 * Default empty dataset state before course data is loaded.
 */
const initialState: DatasetState = {
  participants: [],
  sections: [],
  logRecords: [],
};

/**
 * Root signal store holding the active course dataset in memory (without client storage
 * persistence), $O(1)$ entity maps, derived domain indices, and backend cache synchronization.
 */
export const DatasetStore = signalStore(
  { providedIn: 'root' },

  withState({
    /** Unix timestamp (in seconds) of the most recent successful dataset synchronization. */
    lastUpdatedAt: Math.floor(Date.now() / 1000),
  }),

  withProps((store) => {
    const sessionStore = inject(SessionStore);
    const courseService = inject(CourseService);
    const isRefreshing = signal(false);

    return {
      sessionStore,
      courseService,
      isRefreshing,

      /**
       * Reactive resource loading participants, sections, and log records in parallel
       * whenever `sessionStore.currentCourse` changes.
       */
      data: rxResource({
        defaultValue: initialState,
        params: sessionStore.currentCourse,
        stream: ({ params: course }) =>
          course &&
          forkJoin({
            participants: courseService.getParticipants(course.id),
            sections: courseService.getSections(course.id),
            logRecords: courseService.getLogRecords(course.id),
          }).pipe(
            tap(() => {
              patchState(store, { lastUpdatedAt: Math.floor(Date.now() / 1000) });
            }),
            catchError(() => of(initialState)),
          ),
      }),
    };
  }),

  withComputed(({ data, isRefreshing }) => {
    /** Whether the course dataset is currently loading or evicting remote cache. */
    const isLoading = computed(() => isRefreshing() || data.isLoading());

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
     * enriched log records indexed by deterministic 32-bit FNV-1a IDs.
     */
    const activityIndex = computed<{
      logRecords: readonly IndexedLogRecord[];
      componentMap: ReadonlyMap<number, LogComponent>;
      eventMap: ReadonlyMap<number, LogEvent>;
    }>(() => {
      const rawRecords = data.value().logRecords;
      const logRecords = new Array<IndexedLogRecord>(rawRecords.length);
      const componentMap = new Map<number, LogComponent>();
      const componentIdByName = new Map<string, number>();
      const eventMap = new Map<number, LogEvent>();
      const eventIdsByComponent = new Map<string, Map<string, number>>();

      let isDescending = true;

      for (let i = 0; i < rawRecords.length; i++) {
        const record = rawRecords[i];

        if (isDescending && i > 0 && record.timestamp > rawRecords[i - 1].timestamp) {
          isDescending = false;
        }

        let componentId = componentIdByName.get(record.component);
        let component: LogComponent;

        if (componentId === undefined) {
          componentId = fnv1aHash(record.component);
          component = { id: componentId, name: record.component };
          componentMap.set(componentId, component);
          componentIdByName.set(record.component, componentId);
        } else {
          component = componentMap.get(componentId)!;
        }

        let componentEventMap = eventIdsByComponent.get(record.component);
        if (!componentEventMap) {
          componentEventMap = new Map<string, number>();
          eventIdsByComponent.set(record.component, componentEventMap);
        }

        let eventId = componentEventMap.get(record.event);
        if (eventId === undefined) {
          eventId = fnv1aHash(`${record.component}\0${record.event}`);
          eventMap.set(eventId, { id: eventId, component, name: record.event });
          componentEventMap.set(record.event, eventId);
        }

        logRecords[i] = { ...record, componentId, eventId };
      }

      if (!isDescending) {
        logRecords.sort((a, b) => b.timestamp - a.timestamp);
      }

      return { logRecords, componentMap, eventMap };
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
      /** Activity log records enriched with deterministic component and event IDs. */
      logRecords: computed(() => activityIndex().logRecords),

      // Primary O(1) entity maps ordered by metric domains + participants
      /** Course participants indexed by participant ID. */
      participantMap: computed(() => participantIndex().participantMap),
      /** Unique log components derived from `logRecords`, indexed by FNV-1a ID. */
      componentMap: computed(() => activityIndex().componentMap),
      /** Unique component-event pairs derived from `logRecords`, indexed by FNV-1a ID. */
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
        .refreshCourse(course.id)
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
