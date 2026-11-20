/*
 * Este fichero forma parte de UBUMonitorWeb.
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
 * Módulo enriquecido con el identificador de su sección contenedora.
 */
export type SectionModule = Module & {
  sectionId: number;
};

/**
 * Combinación única de componente y evento registrada en los logs del curso.
 */
export type ComponentEvent = {
  id: number;
  component: string;
  event: string;
};

/**
 * Propiedades de estado del dataset.
 */
export type DatasetState = {
  participants: Participant[];
  logRecords: LogRecord[];
  sections: Section[];
};

/**
 * Estado inicial.
 */
const initialState: DatasetState = {
  participants: [],
  logRecords: [],
  sections: [],
};

/**
 * Store que contiene el dataset completo utilizado por la aplicación.
 */
export const DatasetStore = signalStore(
  { providedIn: 'root' },

  withProps(() => {
    const sessionStore = inject(SessionStore);
    const courseService = inject(CourseService);

    return {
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
    const modules = computed<SectionModule[]>(() =>
      sections().flatMap((section) =>
        section.modules.map((module) => ({
          ...module,
          sectionId: section.id,
        })),
      ),
    );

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

    const components = computed(() => [...new Set(events().map((e) => e.component))]);

    return {
      // Derivados de participants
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

      // Derivados de logEntries
      components,
      events,

      // Derivados de sections y modules
      modules,
      moduleTypes: computed(() =>
        [
          ...new Map(
            modules().map((m) => [m.type, { type: m.type, plural: m.plural, picture: m.picture }]),
          ).values(),
        ].sort((a, b) => a.plural.localeCompare(b.plural)),
      ),

      // Índices O(1) para enriquecer filas y filtrar registros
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
     * Refresca el dataset completo desde las fuentes.
     */
    refresh(): void {
      data.reload();
    },
  })),
);
