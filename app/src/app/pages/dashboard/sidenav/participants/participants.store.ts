/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { withCollection } from '@core/stores/features/collection.feature';
import { signalStore } from '@ngrx/signals';

type ParticipantsFilters = {
  roles: string[];
  groups: string[];
};

const initialFilters: ParticipantsFilters = {
  roles: [],
  groups: [],
};

export const ParticipantsStore = signalStore(
  { providedIn: 'root' },

  withCollection({
    storageKey: 'participants',
    itemsFn: (dataset) => dataset.participants,
    idFn: (participant) => participant.id,
    searchFn: (participant) => participant.fullName,
    filters: initialFilters,
    computeFiltersFn: ({ roles, groups }) => ({
      roleSet: new Set(roles()),
      groupSet: new Set(groups()),
    }),
    predicateFn: (participant, { roleSet, groupSet }) => {
      return (
        (!roleSet.size || participant.roles.some((r) => roleSet.has(r))) &&
        (!groupSet.size || participant.groups.some((g) => groupSet.has(g)))
      );
    },
  }),
);
