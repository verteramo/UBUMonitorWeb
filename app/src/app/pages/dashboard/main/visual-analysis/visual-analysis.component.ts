/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { NgComponentOutlet, formatDate } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  LOCALE_ID,
  Type,
  computed,
  effect,
  inject,
  model,
  signal,
} from '@angular/core';
import { DatasetStore } from '@core/stores/dataset.store';
import { MetricId, MetricsStore } from '@pages/dashboard/sidenav/metrics/metrics.store';
import { ParticipantsStore } from '@pages/dashboard/sidenav/participants/participants.store';
import { ChartToolbarComponent } from './chart-toolbar.component';
import { TableColumn } from './charts/table.chart';
import { ChartRegistry } from './config/charts.config';

@Component({
  selector: 'app-visual-analysis',
  standalone: true,
  imports: [NgComponentOutlet, ChartToolbarComponent],
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      flex: 1;
      min-width: 0;
      min-height: 0;
      overflow: hidden;
      background-color: var(--app-workspace-surface);
    }

    .chart-stage {
      position: relative;
      display: flex;
      flex-direction: column;
      flex: 1;
      min-width: 0;
      min-height: 0;
      padding: var(--app-island-padding);
      overflow: hidden;
      background-color: var(--app-workspace-surface);
    }
  `,
  template: `
    <app-chart-toolbar
      [availableCharts]="availableCharts()"
      [(selectedChart)]="selectedChart"
      [(intersectVisible)]="intersectVisible"
    />

    <div class="chart-stage" role="region" i18n-aria-label aria-label="Visualization canvas">
      @if (activeChartComponent(); as chartCmp) {
        <ng-container *ngComponentOutlet="chartCmp; inputs: chartOutletInputs()" />
      }
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VisualAnalysisComponent {
  private readonly locale = inject(LOCALE_ID);
  private readonly datasetStore = inject(DatasetStore);
  private readonly metricsStore = inject(MetricsStore);
  private readonly participantsStore = inject(ParticipantsStore);

  /** Identificador de la visualización activa actual. */
  readonly selectedChart = model<string>('table');

  /** Si está activo (por defecto), cruza los elementos seleccionados con los visibles tras filtrar. */
  readonly intersectVisible = model<boolean>(true);

  /** Opciones de graficación permitidas para la pestaña de métrica activa. */
  protected readonly availableCharts = computed(() => {
    const activeCategory = this.metricsStore.category();
    return ChartRegistry.filter((chart) => chart.categories.includes(activeCategory));
  });

  /** Conjunto efectivo de IDs de participantes a proyectar (seleccionados o seleccionados ∩ visibles). */
  protected readonly effectiveParticipantIds = computed<ReadonlySet<number>>(() => {
    const selectedIds = this.participantsStore.selectionIdsSet();
    if (!this.intersectVisible() || selectedIds.size === 0) {
      return selectedIds;
    }

    const visibleIds = new Set(this.participantsStore.filteredIds());
    const intersection = new Set<number>();
    for (const id of selectedIds) {
      if (visibleIds.has(id)) {
        intersection.add(id);
      }
    }
    return intersection;
  });

  /** Conjunto efectivo de IDs de métricas a proyectar (seleccionadas o seleccionadas ∩ visibles). */
  protected readonly effectiveMetricIds = computed<ReadonlySet<MetricId>>(() => {
    const category = this.metricsStore.category();
    const selectedIds = this.metricsStore.selectionSets()[category];
    if (!this.intersectVisible() || selectedIds.size === 0) {
      return selectedIds;
    }

    const visibleIds = new Set<MetricId>(this.metricsStore.collections[category].filteredIds());
    const intersection = new Set<MetricId>();
    for (const id of selectedIds) {
      if (visibleIds.has(id)) {
        intersection.add(id);
      }
    }
    return intersection;
  });

  /** Indica si tanto participantes como métricas tienen al menos un elemento efectivo tras aplicar el ámbito. */
  protected readonly hasActiveSelection = computed(
    () => this.effectiveParticipantIds().size > 0 && this.effectiveMetricIds().size > 0,
  );

  /**
   * Logs filtrados por la intersección de participantes efectivos y elementos
   * de métrica efectivos. Si cualquiera de los dos conjuntos queda vacío,
   * devuelve una lista vacía.
   */
  protected readonly filteredLogs = computed(() => {
    if (!this.hasActiveSelection()) {
      return [];
    }

    const userIds = this.effectiveParticipantIds();
    const category = this.metricsStore.category();
    const selectedMetricIds = this.effectiveMetricIds();
    const selectedEventPairs =
      category === 'events' ? this.buildSelectedEventPairs(selectedMetricIds) : null;

    return this.datasetStore.logEntries().filter((log) => {
      const logUserId = this.extractUserId(log.attributes);
      if (logUserId === null || !userIds.has(logUserId)) {
        return false;
      }

      switch (category) {
        case 'components':
          return selectedMetricIds.has(log.component);
        case 'events':
          return selectedEventPairs!.has(`${log.component}\0${log.event}`);
        case 'sections': {
          const sectionId = log.attributes?.['sectionId'];
          return sectionId !== undefined && selectedMetricIds.has(Number(sectionId));
        }
        case 'modules': {
          const moduleId = log.attributes?.['moduleId'];
          return moduleId !== undefined && selectedMetricIds.has(Number(moduleId));
        }
        default:
          return false;
      }
    });
  });

  /** Filas proyectadas para la tabla nativa (aplanando timestamp, participante y atributos). */
  protected readonly tableRows = computed(() => {
    const participantsById = this.datasetStore.participantsById();

    return this.filteredLogs().map((log, index) => {
      const userId = this.extractUserId(log.attributes);
      const participant = userId !== null ? participantsById.get(userId) : undefined;

      return {
        id: `${log.timestamp}-${index}`,
        date: formatDate(log.timestamp * 1000, 'yyyy/MM/dd, HH:mm:ss', this.locale),
        participant: participant?.fullName ?? (userId !== null ? String(userId) : '-'),
        component: log.component,
        event: log.event,
        origin: log.origin,
        ipAddress: log.ipAddress,
      };
    });
  });

  /** Mensaje contextual para el estado vacío de la visualización activa. */
  protected readonly emptyStateMessage = computed(() =>
    this.hasActiveSelection()
      ? $localize`There are no records available for this selection.`
      : $localize`Select participants and metrics to display records.`,
  );

  /** Columnas de la tabla: ancho inicial ajustado a datos visibles y ancho fijo aceptable para Event. */
  protected readonly tableColumns: readonly TableColumn[] = [
    { key: 'date', label: $localize`Date`, minWidth: 145 },
    { key: 'participant', label: $localize`Participant`, minWidth: 135 },
    { key: 'component', label: $localize`Component`, minWidth: 115 },
    { key: 'event', label: $localize`Event`, width: 260, minWidth: 140 },
    { key: 'origin', label: $localize`Origin`, minWidth: 85 },
    { key: 'ipAddress', label: $localize`IP Address`, minWidth: 115 },
  ];

  protected readonly activeChartComponent = signal<Type<unknown> | null>(null);

  protected readonly chartOutletInputs = computed(() => ({
    data: this.tableRows(),
    columns: this.tableColumns,
    emptyMessage: this.emptyStateMessage(),
  }));

  constructor() {
    effect(() => {
      const charts = this.availableCharts();
      const current = this.selectedChart();

      if (charts.length > 0 && !charts.some((c) => c.id === current)) {
        this.selectedChart.set(charts[0].id);
      }
    });

    effect(() => {
      const chartId = this.selectedChart();
      const charts = this.availableCharts();
      const definition = charts.find((c) => c.id === chartId) ?? charts[0];

      if (definition?.loadComponent) {
        definition.loadComponent().then((component) => {
          if (this.selectedChart() === definition.id) {
            this.activeChartComponent.set(component);
          }
        });
      }
    });
  }

  /**
   * Resolves selected event metric IDs into `component\0event` lookup keys.
   *
   * @param selectedIds Active selection set from `EventsStore`.
   * @returns Set of normalized `component\0event` keys.
   */
  private buildSelectedEventPairs(selectedIds: ReadonlySet<MetricId>): Set<string> {
    const eventsById = this.datasetStore.eventsById();
    const pairs = new Set<string>();

    for (const id of selectedIds) {
      if (typeof id === 'number') {
        const item = eventsById.get(id);
        if (item) {
          pairs.add(`${item.component}\0${item.event}`);
        }
      }
    }

    return pairs;
  }

  /**
   * Extracts and normalizes the numeric participant identifier from log attributes.
   *
   * @param attributes Raw log attribute map.
   * @returns Numeric user ID, or `null` if unavailable or non-numeric.
   */
  private extractUserId(attributes: Record<string, unknown> | undefined): number | null {
    const raw = attributes?.['userId'] ?? attributes?.['userid'];
    if (raw === null || raw === undefined || raw === '') {
      return null;
    }
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : null;
  }
}
