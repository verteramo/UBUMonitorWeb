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
  input,
  signal,
  viewChild,
} from '@angular/core';
import { MatDividerModule } from '@angular/material/divider';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule, MatMenuTrigger } from '@angular/material/menu';
import { DatasetStore } from '@core/stores/dataset.store';
import { SelectionStore } from '@core/stores/selection.store';
import { ParticipantStore } from '../../sidenav/participants/participant.store';
import { ChartType } from './chart-toolbar.component';
import { BarChartComponent, BarChartData } from './charts/bar-chart.component';
import { BoxplotChartComponent, BoxplotChartData } from './charts/boxplot-chart.component';
import {
  CHART_COLOR_PALETTES,
  ChartDisplayOptions,
  DEFAULT_CHART_DISPLAY_OPTIONS,
  expandColors,
  LegendPosition,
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
    MatMenuModule,
    MatIconModule,
    MatDividerModule,
    BarChartComponent,
    HeatmapChartComponent,
    BoxplotChartComponent,
    DataTableChartComponent,
  ],
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      flex: 1;
      min-width: 0;
      min-height: 0;
      background-color: var(--mat-sys-surface);
      box-sizing: border-box;
      overflow: hidden;
    }

    .context-menu-trigger {
      position: fixed;
      width: 0;
      height: 0;
      pointer-events: none;
    }

    app-bar-chart,
    app-heatmap-chart,
    app-boxplot-chart,
    app-data-table-chart {
      flex: 1;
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

    .palette-item {
      display: inline-flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      width: 100%;
    }

    .palette-swatches {
      display: inline-flex;
      gap: 3px;
    }

    .swatch {
      width: 12px;
      height: 12px;
      border-radius: 3px;
      border: 1px solid rgba(0, 0, 0, 0.18);
    }

    .custom-colors-panel {
      display: flex;
      flex-direction: column;
      gap: 8px;
      padding: 8px 16px 10px;
      font-size: 13px;
      color: var(--mat-sys-on-surface);
    }

    .color-picker-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      cursor: pointer;

      input[type='color'] {
        width: 28px;
        height: 22px;
        padding: 0;
        border: 1px solid var(--mat-sys-outline-variant);
        border-radius: 4px;
        background: transparent;
        cursor: pointer;
      }
    }
  `,
  host: {
    '(contextmenu)': 'openContextMenu($event)',
  },
  template: `
    <div
      class="context-menu-trigger"
      [style.left.px]="menuPosition().x"
      [style.top.px]="menuPosition().y"
      [matMenuTriggerFor]="chartContextMenu"
    ></div>

    <mat-menu #chartContextMenu="matMenu">
      <button mat-menu-item (click)="toggleDisplayFlag('showLegend')">
        <mat-icon>{{ displayOptions().showLegend ? 'check' : '' }}</mat-icon>
        <span>Leyenda</span>
      </button>

      <button mat-menu-item (click)="toggleDisplayFlag('showAxisTitles')">
        <mat-icon>{{ displayOptions().showAxisTitles ? 'check' : '' }}</mat-icon>
        <span>Títulos de ejes</span>
      </button>

      <button mat-menu-item (click)="toggleDataLabels()">
        <mat-icon>{{ resolvedDataLabels() ? 'check' : '' }}</mat-icon>
        <span>Etiquetas de datos</span>
      </button>

      <button mat-menu-item (click)="toggleDisplayFlag('showGridLines')">
        <mat-icon>{{ displayOptions().showGridLines ? 'check' : '' }}</mat-icon>
        <span>Líneas de cuadrícula</span>
      </button>

      <mat-divider />

      <button
        mat-menu-item
        [matMenuTriggerFor]="legendPositionMenu"
        [disabled]="!displayOptions().showLegend"
      >
        <mat-icon>open_with</mat-icon>
        <span>Posición de la leyenda</span>
      </button>

      <button mat-menu-item [matMenuTriggerFor]="colorsMenu">
        <mat-icon>palette</mat-icon>
        <span>Colores</span>
      </button>

      <mat-divider />

      <button mat-menu-item (click)="resetDisplayOptions()">
        <mat-icon>restart_alt</mat-icon>
        <span>Restablecer vista</span>
      </button>
    </mat-menu>

    <mat-menu #legendPositionMenu="matMenu">
      @for (pos of legendPositions; track pos.id) {
        <button mat-menu-item (click)="setLegendPosition(pos.id)">
          <mat-icon>{{ displayOptions().legendPosition === pos.id ? 'check' : '' }}</mat-icon>
          <span>{{ pos.label }}</span>
        </button>
      }
    </mat-menu>

    <mat-menu #colorsMenu="matMenu">
      @for (palette of colorPalettes; track palette.id) {
        <button mat-menu-item (click)="selectPalette(palette.id)">
          <mat-icon>{{ displayOptions().paletteId === palette.id ? 'check' : '' }}</mat-icon>
          <span class="palette-item">
            <span>{{ palette.label }}</span>
            <span class="palette-swatches">
              <span class="swatch" [style.background-color]="palette.colors[0]"></span>
              <span class="swatch" [style.background-color]="palette.colors[1]"></span>
            </span>
          </span>
        </button>
      }

      <mat-divider />

      <div class="custom-colors-panel" (click)="$event.stopPropagation()">
        <label class="color-picker-row">
          <span>Color principal</span>
          <input
            type="color"
            [value]="primaryColor()"
            (input)="setCustomColor('primaryColor', $any($event.target).value)"
          />
        </label>

        <label class="color-picker-row">
          <span>Color secundario</span>
          <input
            type="color"
            [value]="secondaryColor()"
            (input)="setCustomColor('secondaryColor', $any($event.target).value)"
          />
        </label>
      </div>
    </mat-menu>

    @switch (type()) {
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
          yAxisName="Registros"
          [emptyMessage]="
            'Selecciona al menos un ' +
            activeDimension().singularLabel +
            ' y filtra o selecciona participantes en los paneles laterales.'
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
          yAxisName="Registros"
          [emptyMessage]="
            'Selecciona al menos un ' +
            activeDimension().singularLabel +
            ' y un participante en los paneles laterales.'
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
            'Selecciona al menos un ' +
            activeDimension().singularLabel +
            ' y un participante en los paneles laterales.'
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
          yAxisName="Registros"
          [emptyMessage]="
            'Selecciona al menos un ' +
            activeDimension().singularLabel +
            ' y un participante en los paneles laterales.'
          "
        />
      }

      @case ('table') {
        <app-data-table-chart
          [rows]="tableRows()"
          [emptyMessage]="
            'Selecciona al menos un ' +
            activeDimension().singularLabel +
            ' y un participante en los paneles laterales.'
          "
        />
      }

      @default {
        <div class="placeholder-chart">
          Visualización "{{ type() }}" pendiente de implementación.
        </div>
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VisualAnalysisComponent {
  readonly type = input<ChartType>('total');

  private readonly dataset = inject(DatasetStore);
  private readonly selection = inject(SelectionStore);
  private readonly participantStore = inject(ParticipantStore);

  private readonly contextMenuTrigger = viewChild.required(MatMenuTrigger);

  readonly menuPosition = signal({ x: 0, y: 0 });
  readonly displayOptions = signal<ChartDisplayOptions>(loadSavedDisplayOptions());

  protected readonly colorPalettes = CHART_COLOR_PALETTES;
  protected readonly legendPositions: { id: LegendPosition; label: string }[] = [
    { id: 'top', label: 'Arriba' },
    { id: 'bottom', label: 'Abajo' },
    { id: 'left', label: 'Izquierda' },
    { id: 'right', label: 'Derecha' },
  ];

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

  readonly resolvedDataLabels = computed(() => {
    const explicit = this.displayOptions().showDataLabels;
    if (explicit !== null) {
      return explicit;
    }
    return this.type() === 'heatmap';
  });

  /**
   * Resuelve dinámicamente la colección activa (Componentes, Eventos, Secciones, Módulos)
   * en función de la pestaña seleccionada en el panel inferior izquierdo.
   */
  readonly activeDimension = computed<ActiveDimension>(() => {
    const tab = this.selection.activeLogsTab();
    const data = this.dataset.data.value();

    switch (tab) {
      case 'events': {
        const selected = this.selection.events();
        return {
          axisTitle: 'Eventos',
          singularLabel: 'evento',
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
          axisTitle: 'Secciones',
          singularLabel: 'elemento de sección',
          entries: selectedIds.map((id) => ({
            key: String(id),
            label: idToName.get(id) ?? `Sección ${id}`,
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
          axisTitle: 'Módulos',
          singularLabel: 'módulo',
          entries: selectedIds.map((id) => ({
            key: String(id),
            label: idToName.get(id) ?? `Módulo ${id}`,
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
          axisTitle: 'Componentes',
          singularLabel: 'componente',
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
    if (this.type() === 'table') {
      return;
    }
    event.preventDefault();
    this.menuPosition.set({ x: event.clientX, y: event.clientY });
    this.contextMenuTrigger().openMenu();
  }

  toggleDisplayFlag(key: 'showLegend' | 'showAxisTitles' | 'showGridLines'): void {
    this.displayOptions.update((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  }

  toggleDataLabels(): void {
    const nextValue = !this.resolvedDataLabels();
    this.displayOptions.update((prev) => ({
      ...prev,
      showDataLabels: nextValue,
    }));
  }

  setLegendPosition(legendPosition: LegendPosition): void {
    this.displayOptions.update((prev) => ({
      ...prev,
      legendPosition,
    }));
  }

  selectPalette(paletteId: string): void {
    const preset = CHART_COLOR_PALETTES.find((p) => p.id === paletteId);
    if (!preset) {
      return;
    }
    this.displayOptions.update((prev) => ({
      ...prev,
      paletteId: preset.id,
      primaryColor: preset.colors[0] ?? prev.primaryColor,
      secondaryColor: preset.colors[1] ?? prev.secondaryColor,
    }));
  }

  setCustomColor(key: 'primaryColor' | 'secondaryColor', hex: string): void {
    this.displayOptions.update((prev) => ({
      ...prev,
      paletteId: 'custom',
      [key]: hex,
    }));
  }

  resetDisplayOptions(): void {
    this.displayOptions.set({ ...DEFAULT_CHART_DISPLAY_OPTIONS });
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
      name: participantNames.get(id) || `Participante ${id}`,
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
          name: 'Participantes seleccionados',
          data: entries.map((e) => selectedCounts.get(e.key) ?? 0),
          color: primary,
        },
        {
          name: 'Participantes filtrados',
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
        userName: participantNames.get(userId) || `Participante ${userId}`,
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
