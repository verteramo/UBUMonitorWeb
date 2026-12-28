/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import {
    AfterViewInit,
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    Directive,
    ElementRef,
    LOCALE_ID,
    ViewEncapsulation,
    computed,
    effect,
    inject,
    input,
    model,
    output,
    viewChild,
} from '@angular/core';
import { MatMenuModule } from '@angular/material/menu';
import { PlatformService } from '@core/platform/platform.service';
import { useSnack } from '@shared/composables/snack';
import { VisualizationExportHandler } from '@shared/models/visualization-export.model';
import {
    IMAGE_EXPORT_FILTERS,
    STRUCTURED_EXPORT_FILTERS,
    TabularExportData,
    UNIFIED_EXPORT_FILTERS,
    buildExportFilename,
    dataUrlToImageBlob,
    isImageExtension,
    serializeTabularData,
} from '@shared/utils/export.util';
import * as echarts from 'echarts';
import { NgxEchartsDirective } from 'ngx-echarts';
import { VisToolbarStore } from '../../toolbar/vis-toolbar.store';
import { ChartDisplayOptions, DEFAULT_CHART_DISPLAY_OPTIONS } from './chart-canvas.config';
import { ChartCanvasMenuComponent } from './chart-canvas.menu';
import { ChartCanvasStore } from './chart-canvas.store';

/*********************************************************************
 * Directives & Component
 ********************************************************************/

/**
 * Template directive identifying optional chart-specific action buttons
 * projected to the right side of the workspace filterbar.
 */
@Directive({
  selector: 'ng-template[appChartCanvasControls]',
  standalone: true,
})
export class ChartCanvasControlsDirective {}

/**
 * Shared ECharts canvas host (`app-chart-canvas`) providing container resize handling,
 * reactive dark/light theme synchronization, locale binding via {@link LOCALE_ID},
 * unified image/data export registration, and a right-click display customization menu
 * backed by {@link ChartCanvasStore}.
 */
@Component({
  selector: 'app-chart-canvas',
  standalone: true,
  imports: [NgxEchartsDirective, MatMenuModule, ChartCanvasMenuComponent],
  providers: [ChartCanvasStore],
  encapsulation: ViewEncapsulation.None,
  styles: `
    app-chart-canvas {
      box-sizing: border-box;
      display: flex;
      flex-direction: column;
      flex: 1;
      width: 100%;
      height: 100%;
      padding: var(--app-island-padding);
      min-width: 0;
      min-height: 0;
      overflow: hidden;
    }

    app-chart-canvas .chart-canvas-host {
      flex: 1;
      width: 100%;
      height: 100%;
      min-width: 0;
      min-height: 0;
      overflow: hidden;
    }
  `,
  template: `
    <div
      #chartContainer
      echarts
      class="chart-canvas-host"
      [matContextMenuTriggerFor]="chartMenu.menu()"
      [options]="option()"
      [theme]="chartStore.activeTheme()"
      [initOpts]="initOpts"
      [autoResize]="false"
      (chartInit)="onChartInit($event)"
    ></div>

    <app-chart-canvas-menu #chartMenu [exportHandler]="exportHandler()" />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChartCanvasComponent implements AfterViewInit {
  private readonly localeId = inject(LOCALE_ID);
  private readonly destroyRef = inject(DestroyRef);
  private readonly platform = inject(PlatformService);
  private readonly toolbarStore = inject(VisToolbarStore, { optional: true });
  private readonly snack = useSnack();
  protected readonly chartStore = inject(ChartCanvasStore);

  /** Full ECharts option configuration passed down by the concrete chart component. */
  readonly option = input.required<echarts.EChartsOption>();

  /** Two-way chart visual display options synchronized with the context menu store. */
  readonly displayOptions = model<ChartDisplayOptions>({ ...DEFAULT_CHART_DISPLAY_OPTIONS });

  /** Optional lowercase visualization identifier override (inferred from {@link VisToolbarStore} by default). */
  readonly visualization = input<string | null>(null);

  /** Optional course identifier override (inferred from {@link VisToolbarStore} by default). */
  readonly courseId = input<number | string | null>(null);

  /** Optional structured dataset provider enabling CSV/JSON output in `Save as...`. */
  readonly exportData = input<(() => TabularExportData) | TabularExportData | null>(null);

  /** Optional temporally-expanded dataset provider enabling `Save detailed as...` (`CSV`/`JSON`). */
  readonly detailedExportData = input<(() => TabularExportData) | TabularExportData | null>(null);

  /** Emits the underlying ECharts instance once initialized. */
  readonly chartInit = output<echarts.ECharts>();

  protected readonly initOpts: echarts.EChartsInitOpts = {
    locale: this.localeId.slice(0, 2).toUpperCase(),
  };

  /** Resolved lowercase visualization identifier used in exported filenames. */
  private readonly resolvedVisualization = computed<string>(
    () => this.visualization() ?? this.toolbarStore?.visualization() ?? 'chart',
  );

  /** Resolved Moodle course identifier prefixed to exported filenames. */
  private readonly resolvedCourseId = computed<number | string | null>(
    () => this.courseId() ?? this.toolbarStore?.courseId() ?? null,
  );

  /** Unified export and clipboard handler exposed to both the context menu and workspace toolbar. */
  protected readonly exportHandler = computed<VisualizationExportHandler>(() => {
    const detailedProvider = this.detailedExportData();

    return {
      copyImage: async () => {
        const blob = await this.renderChartImageBlob('png');
        if (!blob) return;
        await this.platform.copyImageToClipboard(blob);
        this.snack($localize`:@@common.imageCopiedToClipboard:Image copied to clipboard.`);
      },
      exportFile: async () => {
        const hasStructuredData = this.exportData() !== null;
        const filters = hasStructuredData ? UNIFIED_EXPORT_FILTERS : IMAGE_EXPORT_FILTERS;

        await this.platform.saveFile({
          suggestedName: buildExportFilename(this.resolvedCourseId(), this.resolvedVisualization()),
          filters,
          createContent: async (ext) => {
            if (isImageExtension(ext) || !hasStructuredData) {
              const blob = await this.renderChartImageBlob(ext);
              if (!blob) {
                throw new Error('Chart canvas is not ready for image export.');
              }
              return blob;
            }
            const dataset = this.resolveTabularData(this.exportData());
            return serializeTabularData(dataset, ext);
          },
        });
      },
      ...(detailedProvider
        ? {
            exportDetailedFile: async () => {
              await this.platform.saveFile({
                suggestedName: buildExportFilename(
                  this.resolvedCourseId(),
                  `${this.resolvedVisualization()}_detailed`,
                ),
                filters: STRUCTURED_EXPORT_FILTERS,
                createContent: (ext) => {
                  const dataset = this.resolveTabularData(detailedProvider);
                  return serializeTabularData(dataset, ext);
                },
              });
            },
          }
        : {}),
    };
  });

  private readonly chartContainer = viewChild.required<ElementRef<HTMLElement>>('chartContainer');
  private chartInstance: echarts.ECharts | null = null;
  private resizeRafId: number | null = null;

  constructor() {
    effect(() => {
      this.chartStore.setDisplayOptions(this.displayOptions());
    });

    effect(() => {
      const updated = this.chartStore.displayOptions();
      const current = this.displayOptions();
      if (!areDisplayOptionsEqual(updated, current)) {
        this.displayOptions.set(updated);
      }
    });

    effect((onCleanup) => {
      if (!this.toolbarStore) return;
      const handler = this.exportHandler();
      this.toolbarStore.setExportHandler(handler);
      onCleanup(() => this.toolbarStore?.clearExportHandler(handler));
    });
  }

  /** Observes container size changes after initial view rendering. */
  ngAfterViewInit(): void {
    const container = this.chartContainer().nativeElement;
    const observer = new ResizeObserver(() => {
      this.scheduleResize();
    });
    observer.observe(container);

    this.destroyRef.onDestroy(() => {
      observer.disconnect();
      if (this.resizeRafId !== null) {
        cancelAnimationFrame(this.resizeRafId);
        this.resizeRafId = null;
      }
    });
  }

  /**
   * Stores the ECharts instance and schedules an initial viewport resize.
   *
   * @param instance Initialized ECharts instance.
   */
  protected onChartInit(instance: echarts.ECharts): void {
    this.chartInstance = instance;
    this.scheduleResize();
    this.chartInit.emit(instance);
  }

  /**
   * Captures the active ECharts viewport as a raster {@link Blob} in the requested format.
   */
  private async renderChartImageBlob(extension: string): Promise<Blob | null> {
    if (!this.chartInstance) return null;

    const backgroundColor = this.resolveHostBackgroundColor();
    const dataUrl = this.chartInstance.getDataURL({
      type: 'png',
      pixelRatio: 2,
      backgroundColor,
    });

    return dataUrlToImageBlob(dataUrl, extension, backgroundColor);
  }

  /**
   * Resolves the computed surface background color so transparent chart canvases export
   * with legible contrast in PNG, JPEG, and WebP.
   */
  private resolveHostBackgroundColor(): string {
    const hostEl = this.chartContainer().nativeElement;
    const bg = getComputedStyle(hostEl).backgroundColor;
    if (bg && bg !== 'transparent' && bg !== 'rgba(0, 0, 0, 0)') {
      return bg;
    }
    return this.chartStore.isDarkTheme() ? '#1b1b1f' : '#ffffff';
  }

  /**
   * Evaluates a static or lazy {@link TabularExportData} provider.
   */
  private resolveTabularData(
    source: (() => TabularExportData) | TabularExportData | null,
  ): TabularExportData {
    if (!source) {
      return { headers: [], rows: [] };
    }
    return typeof source === 'function' ? source() : source;
  }

  /**
   * Synchronizes ECharts viewport dimensions to the flex container on the next animation frame.
   */
  private scheduleResize(): void {
    if (this.resizeRafId !== null) {
      cancelAnimationFrame(this.resizeRafId);
    }
    this.resizeRafId = requestAnimationFrame(() => {
      const container = this.chartContainer().nativeElement;
      const { clientWidth, clientHeight } = container;
      if (this.chartInstance && clientWidth > 0 && clientHeight > 0) {
        this.chartInstance.resize({ width: clientWidth, height: clientHeight });
      }
      this.resizeRafId = null;
    });
  }
}

/*********************************************************************
 * Helpers
 ********************************************************************/

/**
 * Performs a shallow comparison of {@link ChartDisplayOptions} to avoid redundant model writes.
 *
 * @param a First display options object.
 * @param b Second display options object.
 * @returns `true` if all display option keys match by value.
 */
function areDisplayOptionsEqual(a: ChartDisplayOptions, b: ChartDisplayOptions): boolean {
  return (
    a.paletteId === b.paletteId &&
    a.showLegend === b.showLegend &&
    a.legendPosition === b.legendPosition &&
    a.showAxisTitles === b.showAxisTitles &&
    a.showGridLines === b.showGridLines &&
    a.showDataLabels === b.showDataLabels
  );
}
