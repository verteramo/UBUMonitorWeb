/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { computed, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { LogRecord } from '@core/models/log-record';
import { Module } from '@core/models/module';
import { Participant } from '@core/models/participant';
import { Section } from '@core/models/section';
import { CourseService } from '@core/services/course.service';
import { signalStore, withComputed, withMethods, withProps } from '@ngrx/signals';
import { forkJoin } from 'rxjs';
import { SessionStore } from './session.store';

/**
 * Course module enriched with parent section identifier.
 */
export type SectionModule = Module & {
  sectionId: number;
};

/**
 * Unique component-event pair extracted from course activity logs.
 */
export type ComponentEvent = {
  id: number;
  component: string;
  event: string;
};

/**
 * Raw dataset state fetched for active course.
 */
export type DatasetState = {
  participants: Participant[];
  logRecords: LogRecord[];
  sections: Section[];
};

/**
 * Default empty dataset state before course data is loaded.
 */
const initialState: DatasetState = {
  participants: [],
  logRecords: [],
  sections: [],
};

/**
 * Root signal store holding active course dataset, derived domain collections,
 * and $O(1)$ lookup indices used across application.
 */
export const DatasetStore = signalStore(
  { providedIn: 'root' },

  withProps(() => {
    const sessionStore = inject(SessionStore);
    const courseService = inject(CourseService);

    return {
      /**
       * Reactive resource loading participants, log records, and sections in parallel
       * whenever `sessionStore.currentCourse` changes.
       */
      data: rxResource({
        defaultValue: initialState,
        params: sessionStore.currentCourse,
        stream: ({ params: course }) => {
          return (
            course &&
            forkJoin({
              participants: courseService.getParticipants(course.id),
              logRecords: courseService.getLogRecords(course.id),
              sections: courseService.getSections(course.id),
            })
          );
        },
      }),
    };
  }),

  withComputed(({ data }) => ({
    isLoading: computed(() => data.isLoading()),
    participants: computed(() => data.value().participants),
    logEntries: computed(() => data.value().logRecords),
    sections: computed(() => data.value().sections),
  })),

  withComputed(({ participants, logEntries, sections }) => {
    /** Flattened modules across all course sections annotated with parent `sectionId`. */
    const modules = computed<SectionModule[]>(() =>
      sections().flatMap((section) =>
        section.modules.map((module) => ({
          ...module,
          sectionId: section.id,
        })),
      ),
    );

    /**
     * Deduplicated, alphabetically sorted component-event pairs derived from `logEntries`,
     * each assigned sequential numeric `id` starting at `1`.
     */
    const events = computed<ComponentEvent[]>(() => {
      const pairs = new Map<string, Set<string>>();
      for (const entry of logEntries()) {
        let componentEvents = pairs.get(entry.component);
        if (!componentEvents) {
          componentEvents = new Set();
          pairs.set(entry.component, componentEvents);
        }
        componentEvents.add(entry.event);
      }

      return [...pairs.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .flatMap(([component, eventSet]) =>
          [...eventSet].sort((a, b) => a.localeCompare(b)).map((event) => ({ component, event })),
        )
        .map((pair, index) => ({ id: index + 1, ...pair }));
    });

    /** Deduplicated list of component names ordered according to `events`. */
    const components = computed(() => [...new Set(events().map((e) => e.component))]);

    return {
      // Derived from participants
      roles: computed(() => [
        ...new Set(
          participants()
            .flatMap((p) => p.roles)
            .filter(Boolean),
        ),
      ]),
      groups: computed(() => [
        ...new Set(
          participants()
            .flatMap((p) => p.groups)
            .filter(Boolean),
        ),
      ]),

      // Derived from logEntries
      components,
      events,

      // Derived from sections and modules
      modules,
      moduleTypes: computed(() =>
        [
          ...new Map(
            modules().map((m) => [m.type, { type: m.type, plural: m.plural, picture: m.picture }]),
          ).values(),
        ].sort((a, b) => a.plural.localeCompare(b.plural)),
      ),

      // O(1) lookup indices for row enrichment and record filtering
      participantsById: computed(() => new Map(participants().map((p) => [p.id, p]))),
      sectionsById: computed(() => new Map(sections().map((s) => [s.id, s]))),
      modulesById: computed(() => new Map(modules().map((m) => [m.id, m]))),
      eventsById: computed(() => new Map(events().map((e) => [e.id, e]))),
      eventIdsByComponent: computed(() => {
        const map = new Map<string, Map<string, number>>();
        for (const item of events()) {
          let eventMap = map.get(item.component);
          if (!eventMap) {
            eventMap = new Map();
            map.set(item.component, eventMap);
          }
          eventMap.set(item.event, item.id);
        }
        return map;
      }),
    };
  }),

  withMethods(({ data }) => ({
    /**
     * Reloads complete course dataset from backend sources.
     */
    refresh(): void {
      data.reload();
    },
  })),
);
