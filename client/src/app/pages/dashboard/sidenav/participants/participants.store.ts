/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { computed } from '@angular/core';
import { withCollection } from '@core/stores/features/collection.feature';
import { signalStore, withComputed } from '@ngrx/signals';

/**
 * Named grouping of participant identifiers used for comparative cohort analyses.
 */
export type ParticipantCohort = {
  /** Unique cohort discriminator (`effective`, `filtered`, or `group:<name>`). */
  id: `cohort:${'effective' | 'filtered' | `group:${string}`}`;
  /** Localized or domain display label for the cohort. */
  name: string;
  /** Set of participant identifiers belonging to this cohort. */
  participantIds: ReadonlySet<number>;
};

/**
 * Facet filter criteria supported by {@link ParticipantsStore}.
 */
type ParticipantsFilters = {
  /** Active course role names used to filter participants. */
  roles: string[];
  /** Active course group names used to filter participants and scope group cohorts. */
  groups: string[];
};

const initialFilters: ParticipantsFilters = {
  roles: [],
  groups: [],
};

/**
 * Scoped NgRx SignalStore managing participant selection, facet filtering (roles and groups),
 * and derived {@link ParticipantCohort} projections across analytical workspaces.
 */
export const ParticipantsStore = signalStore(
  withCollection({
    storageKey: 'participants',
    itemMapFn: ({ participantMap }) => participantMap,
    labelFn: ({ fullName }) => fullName,
    filters: initialFilters,
    computeFiltersFn: ({ roles, groups }) => ({
      roleSet: new Set(roles()),
      groupSet: new Set(groups()),
    }),
    predicateFn: (participant, { roleSet, groupSet }) => {
      return (
        (!roleSet.size || participant.roles.some((role) => roleSet.has(role))) &&
        (!groupSet.size || participant.groups.some((group) => groupSet.has(group)))
      );
    },
  }),

  withComputed((store) => {
    /**
     * Ordered list of comparison cohorts combining effective selection, active filter
     * subset, and selected course groups across all course participants.
     */
    const cohorts = computed<readonly ParticipantCohort[]>(() => {
      const participantMap = store.itemMap();
      const filteredIdsSet = store.filteredIdsSet();
      const effectiveIdsSet = store.effectiveIdsSet();
      const selectedGroups = store.groups();

      return [
        {
          id: 'cohort:effective',
          name: $localize`:@@dashboard.selectedParticipants:Selected participants`,
          participantIds: effectiveIdsSet,
        },
        {
          id: 'cohort:filtered',
          name: $localize`:@@dashboard.filteredParticipants:Filtered participants`,
          participantIds: filteredIdsSet,
        },
        ...selectedGroups.map((group) => {
          const ids = new Set<number>();
          for (const participant of participantMap.values()) {
            if (participant.groups.includes(group)) {
              ids.add(participant.id);
            }
          }

          return {
            id: `cohort:group:${group}` as const,
            name: group,
            participantIds: ids,
          };
        }),
      ];
    });

    /**
     * Union of all participant identifiers across every active {@link cohorts} entry,
     * allowing single-pass metric matrix queries.
     */
    const universeIdsSet = computed<ReadonlySet<number>>(
      () => new Set(cohorts().flatMap(({ participantIds }) => [...participantIds])),
    );

    return { cohorts, universeIdsSet };
  }),
);
