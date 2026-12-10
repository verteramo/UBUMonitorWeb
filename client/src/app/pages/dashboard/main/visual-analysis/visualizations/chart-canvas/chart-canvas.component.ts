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
  effect,
  inject,
  input,
  model,
  output,
  viewChild,
} from '@angular/core';
import { MatMenuModule } from '@angular/material/menu';
import * as echarts from 'echarts';
import { NgxEchartsDirective } from 'ngx-echarts';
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
 * and a right-click display customization menu backed by {@link ChartCanvasStore}.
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

    <app-chart-canvas-menu #chartMenu />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChartCanvasComponent implements AfterViewInit {
  private readonly localeId = inject(LOCALE_ID);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly chartStore = inject(ChartCanvasStore);

  /** Full ECharts option configuration passed down by the concrete chart component. */
  readonly option = input.required<echarts.EChartsOption>();

  /** Two-way chart visual display options synchronized with the context menu store. */
  readonly displayOptions = model<ChartDisplayOptions>({ ...DEFAULT_CHART_DISPLAY_OPTIONS });

  /** Emits the underlying ECharts instance once initialized. */
  readonly chartInit = output<echarts.ECharts>();

  protected readonly initOpts: echarts.EChartsInitOpts = {
    locale: this.localeId.slice(0, 2).toUpperCase(),
  };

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
