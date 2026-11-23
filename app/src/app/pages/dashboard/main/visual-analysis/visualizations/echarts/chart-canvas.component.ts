/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Directive,
  ElementRef,
  LOCALE_ID,
  TemplateRef,
  ViewEncapsulation,
  computed,
  contentChild,
  inject,
  input,
  model,
  signal,
  viewChild,
} from '@angular/core';
import { MatDividerModule } from '@angular/material/divider';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { StorageStore } from '@core/stores/storage.store';
import * as echarts from 'echarts';
import { NgxEchartsDirective, ThemeOption } from 'ngx-echarts';
import {
  CHART_COLOR_PALETTES,
  ChartDisplayOptions,
  DEFAULT_CHART_DISPLAY_OPTIONS,
  LegendPosition,
  buildEChartsTheme,
} from './chart.config';

/**
 * Template directive identifying optional chart-specific action buttons
 * rendered in the top-right control bar.
 */
@Directive({
  selector: 'ng-template[chartControls]',
  standalone: true,
})
export class ChartControlsDirective {}

/**
 * Shared ECharts canvas host providing container resize handling,
 * reactive dark/light theme synchronization, locale binding via {@link LOCALE_ID},
 * projected chart-specific toolbar buttons, and a right-click display customization menu.
 */
@Component({
  selector: 'app-chart-canvas',
  standalone: true,
  imports: [NgTemplateOutlet, NgxEchartsDirective, MatDividerModule, MatIconModule, MatMenuModule],
  encapsulation: ViewEncapsulation.None,
  styles: `
    app-chart-canvas {
      box-sizing: border-box;
      display: flex;
      flex-direction: column;
      flex: 1;
      gap: 4px;
      width: 100%;
      height: 100%;
      padding: var(--app-island-padding);
      min-width: 0;
      min-height: 0;
      overflow: hidden;
    }

    app-chart-canvas .canvas-header {
      flex-shrink: 0;
      display: flex;
      align-items: center;
      justify-content: flex-end;
    }

    app-chart-canvas .canvas-controls {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 2px;
      background-color: var(--mat-sys-surface-container-low);
      border: 1px solid var(--mat-sys-outline-variant);
      border-radius: var(--app-radius-sm);
    }

    app-chart-canvas .canvas-controls button {
      box-sizing: border-box;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 26px;
      height: 24px;
      padding: 0;
      border: 1px solid transparent;
      border-radius: var(--app-radius-sm);
      background: transparent;
      color: var(--mat-sys-on-surface-variant);
      cursor: pointer;
      transition:
        background-color 140ms ease,
        border-color 140ms ease,
        color 140ms ease;

      mat-icon {
        font-size: 16px;
        width: 16px;
        height: 16px;
        line-height: 16px;
      }

      &:hover:not(.active):not(:disabled) {
        background-color: var(--mat-sys-surface-container);
        color: var(--mat-sys-on-surface);
      }

      &.active {
        background-color: var(--mat-sys-surface);
        border-color: var(--app-selection-border);
        color: var(--app-selection-accent);
      }

      &:focus-visible {
        outline: 2px solid var(--mat-sys-primary);
        outline-offset: 1px;
      }
    }

    app-chart-canvas .chart-host {
      flex: 1;
      width: 100%;
      height: 100%;
      min-width: 0;
      min-height: 0;
      overflow: hidden;
    }

    .chart-palette-swatches {
      display: inline-flex;
      align-items: center;
      gap: 3px;
    }

    .chart-palette-swatch {
      width: 10px;
      height: 10px;
      border-radius: 50%;
      border: 1px solid rgba(0, 0, 0, 0.22);
    }

    .chart-custom-colors {
      display: flex;
      flex-direction: column;
      gap: 6px;
      padding: 6px 14px 4px;
    }

    .chart-color-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      font-size: 13px;
      color: var(--mat-sys-on-surface);
      cursor: pointer;

      input[type='color'] {
        width: 26px;
        height: 20px;
        padding: 0;
        border: 1px solid var(--mat-sys-outline-variant);
        border-radius: var(--app-radius-sm);
        background: transparent;
        cursor: pointer;
      }
    }
  `,
  template: `
    @if (controlsTemplate(); as controlsTpl) {
      <div class="canvas-header">
        <div class="canvas-controls" role="group" i18n-aria-label aria-label="Chart options">
          <ng-container *ngTemplateOutlet="controlsTpl" />
        </div>
      </div>
    }

    <div
      #chartContainer
      echarts
      class="chart-host"
      [matContextMenuTriggerFor]="displayMenu"
      [options]="option()"
      [theme]="activeTheme()"
      [initOpts]="initOpts"
      [autoResize]="false"
      (chartInit)="onChartInit($event)"
    ></div>

    <mat-menu #displayMenu="matMenu" class="app-window-menu">
      <div class="menu-header" i18n>Display</div>
      <mat-divider />

      <button
        mat-menu-item
        role="menuitemcheckbox"
        [attr.aria-checked]="displayOptions().showLegend"
        (click)="toggleOption('showLegend')"
      >
        <span class="app-menu-item-row">
          <span i18n>Legend</span>
          @if (displayOptions().showLegend) {
            <mat-icon class="app-menu-check" aria-hidden="true">check</mat-icon>
          }
        </span>
      </button>

      <button
        mat-menu-item
        role="menuitemcheckbox"
        [attr.aria-checked]="displayOptions().showAxisTitles"
        (click)="toggleOption('showAxisTitles')"
      >
        <span class="app-menu-item-row">
          <span i18n>Axis titles</span>
          @if (displayOptions().showAxisTitles) {
            <mat-icon class="app-menu-check" aria-hidden="true">check</mat-icon>
          }
        </span>
      </button>

      <button
        mat-menu-item
        role="menuitemcheckbox"
        [attr.aria-checked]="displayOptions().showDataLabels"
        (click)="toggleOption('showDataLabels')"
      >
        <span class="app-menu-item-row">
          <span i18n>Data labels</span>
          @if (displayOptions().showDataLabels) {
            <mat-icon class="app-menu-check" aria-hidden="true">check</mat-icon>
          }
        </span>
      </button>

      <button
        mat-menu-item
        role="menuitemcheckbox"
        [attr.aria-checked]="displayOptions().showGridLines"
        (click)="toggleOption('showGridLines')"
      >
        <span class="app-menu-item-row">
          <span i18n>Grid lines</span>
          @if (displayOptions().showGridLines) {
            <mat-icon class="app-menu-check" aria-hidden="true">check</mat-icon>
          }
        </span>
      </button>

      <mat-divider />

      <button mat-menu-item [matMenuTriggerFor]="legendPosMenu">
        <span i18n>Legend position</span>
      </button>

      <button mat-menu-item [matMenuTriggerFor]="paletteMenu">
        <span i18n>Color palette</span>
      </button>

      <mat-divider />

      <button mat-menu-item (click)="resetOptions()">
        <span i18n>Reset defaults</span>
      </button>
    </mat-menu>

    <mat-menu #legendPosMenu="matMenu" class="app-window-menu">
      <div class="menu-header" i18n>Legend position</div>
      <mat-divider />

      @for (pos of legendPositions; track pos.id) {
        <button
          mat-menu-item
          role="menuitemradio"
          [attr.aria-checked]="displayOptions().legendPosition === pos.id"
          (click)="setLegendPosition(pos.id)"
        >
          <span class="app-menu-item-row">
            <span>{{ pos.label }}</span>
            @if (displayOptions().legendPosition === pos.id) {
              <mat-icon class="app-menu-check" aria-hidden="true">check</mat-icon>
            }
          </span>
        </button>
      }
    </mat-menu>

    <mat-menu #paletteMenu="matMenu" class="app-window-menu">
      <div class="menu-header" i18n>Color palette</div>
      <mat-divider />

      @for (palette of palettes; track palette.id) {
        <button
          mat-menu-item
          role="menuitemradio"
          [attr.aria-checked]="displayOptions().paletteId === palette.id"
          (click)="setPalette(palette.id)"
        >
          <span class="app-menu-item-row">
            <span>{{ palette.label }}</span>
            <span class="chart-palette-swatches">
              @for (swatch of palette.colors.slice(0, 4); track swatch) {
                <span class="chart-palette-swatch" [style.background-color]="swatch"></span>
              }
              @if (displayOptions().paletteId === palette.id) {
                <mat-icon class="app-menu-check" aria-hidden="true">check</mat-icon>
              }
            </span>
          </span>
        </button>
      }

      <mat-divider />

      <div class="chart-custom-colors" (click)="$event.stopPropagation()">
        <label class="chart-color-row">
          <span i18n>Primary color</span>
          <input
            type="color"
            [value]="displayOptions().primaryColor"
            (input)="setCustomColor('primaryColor', $any($event.target).value)"
          />
        </label>
        <label class="chart-color-row">
          <span i18n>Secondary color</span>
          <input
            type="color"
            [value]="displayOptions().secondaryColor"
            (input)="setCustomColor('secondaryColor', $any($event.target).value)"
          />
        </label>
      </div>
    </mat-menu>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChartCanvasComponent implements AfterViewInit {
  private readonly document = inject(DOCUMENT);
  private readonly localeId = inject(LOCALE_ID);
  private readonly storageStore = inject(StorageStore);
  private readonly destroyRef = inject(DestroyRef);

  readonly option = input.required<echarts.EChartsOption>();
  readonly displayOptions = model<ChartDisplayOptions>({ ...DEFAULT_CHART_DISPLAY_OPTIONS });

  protected readonly controlsTemplate = contentChild(ChartControlsDirective, {
    read: TemplateRef,
  });

  protected readonly initOpts: echarts.EChartsInitOpts = {
    locale: this.localeId.slice(0, 2).toUpperCase(),
  };

  protected readonly palettes = CHART_COLOR_PALETTES;
  protected readonly legendPositions: readonly { id: LegendPosition; label: string }[] = [
    { id: 'top', label: $localize`Top` },
    { id: 'bottom', label: $localize`Bottom` },
    { id: 'left', label: $localize`Left` },
    { id: 'right', label: $localize`Right` },
  ];

  private readonly chartContainer = viewChild.required<ElementRef<HTMLElement>>('chartContainer');
  private readonly prefersDarkScheme = signal<boolean>(false);

  protected readonly activeTheme = computed<ThemeOption>(() => {
    const theme = this.storageStore.activeStore().theme();
    const isDark = theme === 'dark' || (theme === 'system' && this.prefersDarkScheme());
    return buildEChartsTheme(isDark);
  });

  private chartInstance: echarts.ECharts | null = null;
  private resizeRafId: number | null = null;

  constructor() {
    const mediaQuery = this.document.defaultView?.matchMedia?.('(prefers-color-scheme: dark)');
    if (mediaQuery) {
      this.prefersDarkScheme.set(mediaQuery.matches);
      const onChange = (event: MediaQueryListEvent): void =>
        this.prefersDarkScheme.set(event.matches);
      mediaQuery.addEventListener('change', onChange);
      this.destroyRef.onDestroy(() => mediaQuery.removeEventListener('change', onChange));
    }
  }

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

  protected onChartInit(instance: echarts.ECharts): void {
    this.chartInstance = instance;
    this.scheduleResize();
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

  protected toggleOption(
    key: 'showLegend' | 'showAxisTitles' | 'showDataLabels' | 'showGridLines',
  ): void {
    const current = this.displayOptions();
    this.displayOptions.set({ ...current, [key]: !current[key] });
  }

  protected setLegendPosition(legendPosition: LegendPosition): void {
    this.displayOptions.set({ ...this.displayOptions(), legendPosition });
  }

  protected setPalette(paletteId: string): void {
    const preset = CHART_COLOR_PALETTES.find((p) => p.id === paletteId);
    this.displayOptions.set({
      ...this.displayOptions(),
      paletteId,
      primaryColor: preset?.colors[0] ?? this.displayOptions().primaryColor,
      secondaryColor: preset?.colors[1] ?? this.displayOptions().secondaryColor,
    });
  }

  protected setCustomColor(key: 'primaryColor' | 'secondaryColor', value: string): void {
    this.displayOptions.set({
      ...this.displayOptions(),
      paletteId: 'custom',
      [key]: value,
    });
  }

  protected resetOptions(): void {
    this.displayOptions.set({ ...DEFAULT_CHART_DISPLAY_OPTIONS });
  }
}
