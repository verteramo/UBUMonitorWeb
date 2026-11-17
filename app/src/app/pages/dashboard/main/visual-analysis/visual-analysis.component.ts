/*
 * Este fichero forma parte de UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { DatasetStore } from '@core/stores/dataset.store';
import { SelectionStore } from '@core/stores/selection.store';
import { SectionLayoutComponent } from '@shared/components/section-layout.component';
import { ParticipantStore } from '../../sidenav/participants/participant.store';
import { ChartContextMenuComponent } from './chart-context-menu.component';
import { ChartToolbarComponent, ChartType } from './chart-toolbar.component';
import { BarChartComponent, BarChartData } from './charts/bar-chart.component';
import { BoxplotChartComponent, BoxplotChartData } from './charts/boxplot-chart.component';
import {
  ChartDisplayOptions,
  DEFAULT_CHART_DISPLAY_OPTIONS,
  expandColors,
  resolveColorScheme,
} from './charts/chart-display.types';
import { DataTableChartComponent, LogTableRow } from './charts/data-table-chart.component';
import { HeatmapChartComponent, HeatmapData } from './charts/heatmap-chart.component';

const STORAGE_KEY = 'ubumonitor.visualAnalysis.displayOptions';

function loadSavedDisplayOptions(): ChartDisplayOptions {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { ...DEFAULT_CHART_DISPLAY_OPTIONS };
    }
    return { ...DEFAULT_CHART_DISPLAY_OPTIONS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_CHART_DISPLAY_OPTIONS };
  }
}

const DATE_FORMATTER = new Intl.DateTimeFormat('es-ES', {
  day: '2-digit',
  month: '2-digit',
  year: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
});

const EUROPEAN_DATE_REGEX = /^(\d{1,2})\/(\d{1,2})\/(\d{2,4})[,\s]+(\d{1,2}):(\d{2})(?::(\d{2}))?/;

function parseLogDatetime(datetime: string): { timestamp: number; formatted: string } {
  const value = datetime?.trim();
  if (!value) {
    return { timestamp: 0, formatted: '' };
  }

  const euMatch = EUROPEAN_DATE_REGEX.exec(value);
  if (euMatch) {
    const day = Number(euMatch[1]);
    const month = Number(euMatch[2]) - 1;
    const rawYear = Number(euMatch[3]);
    const year = rawYear < 100 ? 2000 + rawYear : rawYear;
    const hour = Number(euMatch[4]);
    const minute = Number(euMatch[5]);
    const second = Number(euMatch[6] ?? 0);

    const date = new Date(year, month, day, hour, minute, second);
    const ms = date.getTime();
    if (!Number.isNaN(ms)) {
      return {
        timestamp: ms,
        formatted: DATE_FORMATTER.format(date).replace(',', ''),
      };
    }
  }

  const parsedMs = Date.parse(value);
  if (!Number.isNaN(parsedMs)) {
    return {
      timestamp: parsedMs,
      formatted: DATE_FORMATTER.format(new Date(parsedMs)).replace(',', ''),
    };
  }

  return { timestamp: 0, formatted: value };
}

interface DimensionEntry {
  key: string;
  label: string;
}

interface ActiveDimension {
  axisTitle: string;
  singularLabel: string;
  entries: DimensionEntry[];
  extractKey: (log: {
    component?: string;
    event?: string;
    attributes?: Record<string, unknown>;
  }) => string | undefined;
}

@Component({
  selector: 'app-visual-analysis',
  standalone: true,
  imports: [
    SectionLayoutComponent,
    ChartToolbarComponent,
    ChartContextMenuComponent,
    BarChartComponent,
    HeatmapChartComponent,
    BoxplotChartComponent,
    DataTableChartComponent,
  ],
  styles: `
    :host {
      box-sizing: border-box;
      display: flex;
      flex-direction: column;
      flex: 1;
      width: 100%;
      height: 100%;
      min-width: 0;
      min-height: 0;
      overflow: hidden;
    }

    app-bar-chart,
    app-heatmap-chart,
    app-boxplot-chart,
    app-data-table-chart {
      display: flex;
      flex-direction: column;
      flex: 1;
      width: 100%;
      height: 100%;
      min-width: 0;
      min-height: 0;
    }

    .placeholder-chart {
      flex: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      color: var(--mat-sys-on-surface-variant);
      font-style: italic;
    }
  `,
  host: {
    '(contextmenu)': 'openContextMenu($event)',
  },
  template: `
    <app-chart-context-menu
      [(options)]="displayOptions"
      [defaultDataLabels]="selectedChart() === 'heatmap'"
    />

    <app-section-layout>
      <app-chart-toolbar header [(selectedChart)]="selectedChart" />

      @switch (selectedChart()) {
        @case ('total') {
          <app-bar-chart
            [data]="totalBarData()"
            [palette]="colorScheme().colors"
            [showLegend]="displayOptions().showLegend"
            [legendPosition]="displayOptions().legendPosition"
            [showAxisTitles]="displayOptions().showAxisTitles"
            [showDataLabels]="resolvedDataLabels()"
            [showGridLines]="displayOptions().showGridLines"
            [xAxisName]="activeDimension().axisTitle"
            yAxisName="Participants"
            [emptyMessage]="
              'Select at least one ' +
              activeDimension().singularLabel +
              ' and filter or select participants in the side panels.'
            "
          />
        }

        @case ('stacked-bar') {
          <app-bar-chart
            [data]="stackedBarData()"
            [stacked]="true"
            [palette]="stackedPalette()"
            [showLegend]="displayOptions().showLegend"
            [legendPosition]="displayOptions().legendPosition"
            [showAxisTitles]="displayOptions().showAxisTitles"
            [showDataLabels]="resolvedDataLabels()"
            [showGridLines]="displayOptions().showGridLines"
            [xAxisName]="activeDimension().axisTitle"
            yAxisName="Participants"
            [emptyMessage]="
              'Select at least one ' +
              activeDimension().singularLabel +
              ' and a participant in the side panels.'
            "
          />
        }

        @case ('heatmap') {
          <app-heatmap-chart
            [data]="heatmapData()"
            [colorRange]="colorScheme().heatmapRange"
            [showLegend]="displayOptions().showLegend"
            [legendPosition]="displayOptions().legendPosition"
            [showAxisTitles]="displayOptions().showAxisTitles"
            [showDataLabels]="resolvedDataLabels()"
            [showGridLines]="displayOptions().showGridLines"
            [xAxisName]="activeDimension().axisTitle"
            [emptyMessage]="
              'Select at least one ' +
              activeDimension().singularLabel +
              ' and a participant in the side panels.'
            "
          />
        }

        @case ('boxplot-elem') {
          <app-boxplot-chart
            [data]="boxplotElemData()"
            [primaryColor]="primaryColor()"
            [secondaryColor]="secondaryColor()"
            [showLegend]="displayOptions().showLegend"
            [legendPosition]="displayOptions().legendPosition"
            [showAxisTitles]="displayOptions().showAxisTitles"
            [showDataLabels]="resolvedDataLabels()"
            [showGridLines]="displayOptions().showGridLines"
            [xAxisName]="activeDimension().axisTitle"
            yAxisName="Participants"
            [emptyMessage]="
              'Select at least one ' +
              activeDimension().singularLabel +
              ' and a participant in the side panels.'
            "
          />
        }

        @case ('table') {
          <app-data-table-chart
            [rows]="tableRows()"
            [emptyMessage]="
              'Select at least one ' +
              activeDimension().singularLabel +
              ' and a participant in the side panels.'
            "
          />
        }

        @default {
          <div class="placeholder-chart">
            Visualization "{{ selectedChart() }}" pending implementation.
          </div>
        }
      }
    </app-section-layout>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VisualAnalysisComponent {
  readonly selectedChart = signal<ChartType>('table');

  private readonly dataset = inject(DatasetStore);
  private readonly selection = inject(SelectionStore);
  private readonly participantStore = inject(ParticipantStore);
  private readonly contextMenu = viewChild.required(ChartContextMenuComponent);

  readonly displayOptions = signal<ChartDisplayOptions>(loadSavedDisplayOptions());

  readonly colorScheme = computed(() => resolveColorScheme(this.displayOptions()));
  readonly primaryColor = computed(
    () => this.colorScheme().colors[0] ?? this.displayOptions().primaryColor,
  );
  readonly secondaryColor = computed(
    () => this.colorScheme().colors[1] ?? this.displayOptions().secondaryColor,
  );
  readonly stackedPalette = computed(() =>
    expandColors(this.colorScheme().colors, this.stackedBarData().series.length),
  );

  readonly resolvedDataLabels = computed(
    () => this.displayOptions().showDataLabels ?? this.selectedChart() === 'heatmap',
  );

  readonly activeDimension = computed<ActiveDimension>(() => {
    const tab = this.selection.activeLogsTab();
    const data = this.dataset.data.value();

    switch (tab) {
      case 'events': {
        const selected = this.selection.events();
        return {
          axisTitle: $localize`Events`,
          singularLabel: 'event',
          entries: selected.map((ev) => ({ key: ev, label: ev })),
          extractKey: (log) => log.event,
        };
      }

      case 'sections': {
        const selectedIds = this.selection.sections();
        const sections = data?.sections ?? [];
        const idToName = new Map(sections.map((s) => [s.id, s.name]));
        const nameToId = new Map(sections.map((s) => [s.name, String(s.id)]));

        return {
          axisTitle: $localize`Sections`,
          singularLabel: 'section element',
          entries: selectedIds.map((id) => ({
            key: String(id),
            label: idToName.get(id) ?? `Section ${id}`,
          })),
          extractKey: (log) => {
            const attrs = log.attributes;
            if (!attrs) return undefined;
            if (attrs['sectionId'] !== undefined && attrs['sectionId'] !== null) {
              return String(attrs['sectionId']);
            }
            const sectionName = attrs['sectionName'];
            return typeof sectionName === 'string' ? nameToId.get(sectionName) : undefined;
          },
        };
      }

      case 'modules': {
        const selectedIds = this.selection.modules();
        const modules = data?.modules ?? [];
        const idToName = new Map(modules.map((m) => [m.id, m.name]));
        const nameToId = new Map(modules.map((m) => [m.name, String(m.id)]));

        return {
          axisTitle: $localize`Modules`,
          singularLabel: 'module',
          entries: selectedIds.map((id) => ({
            key: String(id),
            label: idToName.get(id) ?? `Module ${id}`,
          })),
          extractKey: (log) => {
            const attrs = log.attributes;
            if (!attrs) return undefined;
            if (attrs['moduleId'] !== undefined && attrs['moduleId'] !== null) {
              return String(attrs['moduleId']);
            }
            const moduleName = attrs['moduleName'];
            return typeof moduleName === 'string' ? nameToId.get(moduleName) : undefined;
          },
        };
      }

      case 'components':
      default: {
        const selected = this.selection.components();
        return {
          axisTitle: $localize`Components`,
          singularLabel: 'component',
          entries: selected.map((comp) => ({ key: comp, label: comp })),
          extractKey: (log) => log.component,
        };
      }
    }
  });

  constructor() {
    effect(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.displayOptions()));
      } catch {
        // Ignorar si el almacenamiento está bloqueado
      }
    });
  }

  openContextMenu(event: MouseEvent): void {
    if (this.selectedChart() === 'table') {
      return;
    }
    event.preventDefault();
    this.contextMenu().open(event.clientX, event.clientY);
  }

  private readonly participantNamesMap = computed(() => {
    const map = new Map<number | string, string>();
    for (const participant of this.participantStore.items()) {
      map.set(participant.id, String(participant.fullName ?? ''));
    }
    return map;
  });

  private readonly participantCategoryMatrix = computed<{
    categories: string[];
    participants: { id: number | string; name: string }[];
    counts: number[][];
  }>(() => {
    const { entries, extractKey } = this.activeDimension();
    const selectedParticipants = this.selection.participants();
    const participantNames = this.participantNamesMap();
    const logs = this.dataset.data.value()?.logs ?? [];

    if (entries.length === 0 || selectedParticipants.length === 0 || logs.length === 0) {
      return {
        categories: [],
        participants: [],
        counts: [],
      };
    }

    const participants = selectedParticipants.map((id) => ({
      id,
      name: participantNames.get(id) || `Participant ${id}`,
    }));

    const participantIndexMap = new Map(selectedParticipants.map((id, idx) => [id, idx]));
    const catIndexMap = new Map(entries.map((entry, idx) => [entry.key, idx]));

    const counts = Array.from({ length: participants.length }, () =>
      new Array<number>(entries.length).fill(0),
    );

    for (const log of logs) {
      const key = extractKey(log);
      const userId = log.attributes?.userId;
      if (key === undefined || userId === undefined) {
        continue;
      }

      const catIdx = catIndexMap.get(key);
      if (catIdx === undefined) {
        continue;
      }

      const participantIdx = participantIndexMap.get(userId);
      if (participantIdx !== undefined) {
        counts[participantIdx][catIdx] += 1;
      }
    }

    return {
      categories: entries.map((e) => e.label),
      participants,
      counts,
    };
  });

  readonly totalBarData = computed<BarChartData>(() => {
    const { entries, extractKey } = this.activeDimension();
    const selectedParticipants = this.selection.participants();
    const filteredParticipants = this.participantStore.filteredItems();
    const logs = this.dataset.data.value()?.logs ?? [];
    const primary = this.primaryColor();
    const secondary = this.secondaryColor();

    if (
      entries.length === 0 ||
      (selectedParticipants.length === 0 && filteredParticipants.length === 0) ||
      logs.length === 0
    ) {
      return { categories: [], series: [] };
    }

    const selectedParticipantsSet = new Set(selectedParticipants);
    const filteredParticipantsSet = new Set(filteredParticipants.map((p) => p.id));

    const selectedCounts = new Map<string, number>();
    const filteredCounts = new Map<string, number>();

    for (const entry of entries) {
      selectedCounts.set(entry.key, 0);
      filteredCounts.set(entry.key, 0);
    }

    for (const log of logs) {
      const key = extractKey(log);
      if (key === undefined || !selectedCounts.has(key)) {
        continue;
      }

      const userId = log.attributes?.userId;
      if (userId === undefined) {
        continue;
      }

      if (selectedParticipantsSet.has(userId)) {
        selectedCounts.set(key, selectedCounts.get(key)! + 1);
      }

      if (filteredParticipantsSet.has(userId)) {
        filteredCounts.set(key, filteredCounts.get(key)! + 1);
      }
    }

    return {
      categories: entries.map((e) => e.label),
      series: [
        {
          name: $localize`Selected participants`,
          data: entries.map((e) => selectedCounts.get(e.key) ?? 0),
          color: primary,
        },
        {
          name: $localize`Filtered participants`,
          data: entries.map((e) => filteredCounts.get(e.key) ?? 0),
          color: secondary,
        },
      ],
    };
  });

  readonly stackedBarData = computed<BarChartData>(() => {
    const { categories, participants, counts } = this.participantCategoryMatrix();

    return {
      categories,
      series: participants.map((participant, participantIdx) => ({
        name: participant.name,
        data: counts[participantIdx] ?? [],
      })),
    };
  });

  readonly heatmapData = computed<HeatmapData>(() => {
    const { categories, participants, counts } = this.participantCategoryMatrix();

    if (categories.length === 0 || participants.length === 0) {
      return { xCategories: [], yCategories: [], values: [] };
    }

    const reversedParticipants = [...participants].reverse();
    const values: [number, number, number][] = [];

    reversedParticipants.forEach((_, visualYIdx) => {
      const originalParticipantIdx = participants.length - 1 - visualYIdx;
      for (let xIdx = 0; xIdx < categories.length; xIdx++) {
        values.push([xIdx, visualYIdx, counts[originalParticipantIdx][xIdx]]);
      }
    });

    return {
      xCategories: categories,
      yCategories: reversedParticipants.map((p) => p.name),
      values,
    };
  });

  readonly boxplotElemData = computed<BoxplotChartData>(() => {
    const { categories, participants, counts } = this.participantCategoryMatrix();

    if (categories.length === 0 || participants.length === 0) {
      return { categories: [], distributions: [] };
    }

    const distributions = categories.map((_, catIdx) =>
      participants.map((__, participantIdx) => counts[participantIdx][catIdx]),
    );

    return {
      categories,
      distributions,
    };
  });

  readonly tableRows = computed<LogTableRow[]>(() => {
    const { entries, extractKey } = this.activeDimension();
    const selectedParticipants = this.selection.participants();
    const participantNames = this.participantNamesMap();
    const logs = this.dataset.data.value()?.logs ?? [];

    if (entries.length === 0 || selectedParticipants.length === 0 || logs.length === 0) {
      return [];
    }

    const activeKeys = new Set(entries.map((e) => e.key));
    const activeParticipants = new Set(selectedParticipants);
    const rows: LogTableRow[] = [];

    logs.forEach((log, idx) => {
      const key = extractKey(log);
      if (key === undefined || !activeKeys.has(key)) {
        return;
      }

      const userId = log.attributes?.userId;
      if (userId === undefined || !activeParticipants.has(userId)) {
        return;
      }

      const { timestamp, formatted } = parseLogDatetime(log.datetime);

      rows.push({
        id: idx,
        timestamp,
        dateFormatted: formatted,
        userName: participantNames.get(userId) || `Participant ${userId}`,
        component: log.component,
        event: log.event ?? '',
        section: log.attributes?.sectionName ?? '',
        courseModule: log.attributes?.moduleName ?? '',
        origin: log.origin ?? '',
        ip: log.ipAddress ?? '',
      });
    });

    return rows;
  });
}
