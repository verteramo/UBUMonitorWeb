/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import {
  ChangeDetectionStrategy,
  Component,
  ComponentRef,
  DestroyRef,
  EnvironmentInjector,
  Injectable,
  createComponent,
  inject,
  input,
} from '@angular/core';
import { DistributionBoxStats, formatStat } from '../../queries/distribution.query';

/*********************************************************************
 * Types
 ********************************************************************/

/* Marker badge styling for tooltip headers and rows. */
export type TooltipMarker = {
  color: string;
  shape?: 'circle' | 'square';
};

/* Single data row inside a tooltip section. */
export type ChartCanvasTooltipRow = {
  label: string;
  value?: string | number;
  suffix?: string;
  marker?: TooltipMarker;
};

/* Optional titled group of rows within a tooltip. */
export type ChartCanvasTooltipSection = {
  title?: string;
  rows: readonly ChartCanvasTooltipRow[];
};

/* Structured payload rendered by ChartCanvasTooltipComponent. */
export type ChartCanvasTooltipData = {
  title?: string;
  titleMarker?: TooltipMarker;
  subtitle?: string;
  subtitleMarker?: TooltipMarker;
  sections: readonly ChartCanvasTooltipSection[];
};

/*********************************************************************
 * Components & Helpers
 ********************************************************************/

/**
 * Reusable declarative tooltip component rendered into ECharts `tooltip.formatter`
 * as a native {@link HTMLElement}, leveraging Angular's automatic HTML escaping
 * and Material 3 design tokens without inline HTML string concatenation.
 */
@Component({
  selector: 'app-chart-canvas-tooltip',
  standalone: true,
  styles: `
    :host {
      display: block;
      font-size: 12px;
      line-height: 1.4;
      color: inherit;
    }

    .tooltip-header {
      display: flex;
      align-items: center;
      font-weight: 600;
      margin-bottom: 2px;
    }

    .tooltip-subtitle {
      display: flex;
      align-items: center;
      margin-bottom: 4px;
    }

    .tooltip-marker {
      flex-shrink: 0;
      display: inline-block;
      width: 9px;
      height: 9px;
      margin-right: 6px;
      border-radius: 2px;

      &.is-circle {
        border-radius: 50%;
      }
    }

    .tooltip-section {
      &.has-divider {
        margin-top: 6px;
        padding-top: 4px;
        border-top: 1px solid color-mix(in srgb, currentColor 18%, transparent);
      }
    }

    .tooltip-section-title {
      font-weight: 600;
      margin-bottom: 2px;
    }

    .tooltip-row {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 12px;
    }

    .tooltip-label {
      display: inline-flex;
      align-items: center;
      min-width: 0;
    }

    .tooltip-value {
      white-space: nowrap;
    }

    .tooltip-suffix {
      font-weight: 400;
      opacity: 0.85;
    }
  `,
  template: `
    @if (data(); as model) {
      @if (model.title) {
        <div class="tooltip-header">
          @if (model.titleMarker; as marker) {
            <span
              class="tooltip-marker"
              [class.is-circle]="marker.shape === 'circle'"
              [style.background-color]="marker.color"
            ></span>
          }
          <span>{{ model.title }}</span>
        </div>
      }

      @if (model.subtitle) {
        <div class="tooltip-subtitle">
          @if (model.subtitleMarker; as marker) {
            <span
              class="tooltip-marker"
              [class.is-circle]="marker.shape === 'circle'"
              [style.background-color]="marker.color"
            ></span>
          }
          <span>{{ model.subtitle }}</span>
        </div>
      }

      @for (section of model.sections; track $index) {
        <div class="tooltip-section" [class.has-divider]="$index > 0 || !!section.title">
          @if (section.title) {
            <div class="tooltip-section-title">{{ section.title }}</div>
          }

          @for (row of section.rows; track $index) {
            <div class="tooltip-row">
              <span class="tooltip-label">
                @if (row.marker; as marker) {
                  <span
                    class="tooltip-marker"
                    [class.is-circle]="marker.shape === 'circle'"
                    [style.background-color]="marker.color"
                  ></span>
                }
                <span>{{ row.label }}</span>
              </span>

              @if (row.value !== undefined) {
                <span class="tooltip-value">
                  <strong>{{ row.value }}</strong>
                  @if (row.suffix) {
                    <span class="tooltip-suffix"> {{ row.suffix }}</span>
                  }
                </span>
              }
            </div>
          }
        </div>
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChartCanvasTooltipComponent {
  /** Structured tooltip model bound to the rendered tooltip view. */
  readonly data = input<ChartCanvasTooltipData | null>(null);
}

/**
 * Renders structured {@link ChartCanvasTooltipData} into a reusable offscreen
 * {@link ChartCanvasTooltipComponent} DOM node suitable for ECharts `tooltip.formatter`.
 */
@Injectable({ providedIn: 'root' })
export class ChartCanvasTooltipRenderer {
  private readonly injector = inject(EnvironmentInjector);
  private readonly destroyRef = inject(DestroyRef);
  private componentRef: ComponentRef<ChartCanvasTooltipComponent> | null = null;

  constructor() {
    this.destroyRef.onDestroy(() => {
      this.componentRef?.destroy();
      this.componentRef = null;
    });
  }

  /**
   * Synchronously updates the shared tooltip host and returns its root {@link HTMLElement}.
   *
   * @param data Structured tooltip model to display.
   * @returns Populated DOM element for ECharts tooltip rendering.
   */
  render(data: ChartCanvasTooltipData): HTMLElement {
    if (!this.componentRef) {
      this.componentRef = createComponent(ChartCanvasTooltipComponent, {
        environmentInjector: this.injector,
      });
    }

    this.componentRef.setInput('data', data);
    this.componentRef.changeDetectorRef.detectChanges();
    return this.componentRef.location.nativeElement as HTMLElement;
  }
}

/**
 * Maps descriptive distribution statistics into a {@link ChartCanvasTooltipData} model
 * shared by Boxplot and Violin visualizations.
 *
 * @param params Category label, cohort metadata, summary stats, and detail level.
 * @returns Structured {@link ChartCanvasTooltipData}.
 */
export function buildDistributionStatsTooltip(params: {
  categoryLabel: string;
  cohortName: string;
  color: string;
  stats: DistributionBoxStats;
  includeWhiskersAndSd: boolean;
}): ChartCanvasTooltipData {
  const { categoryLabel, cohortName, color, stats, includeWhiskersAndSd } = params;

  const rows: ChartCanvasTooltipRow[] = [
    { label: 'n', value: stats.count },
    { label: 'min', value: formatStat(stats.min) },
    ...(includeWhiskersAndSd ? [{ label: 'whiskerMin', value: formatStat(stats.whiskerMin) }] : []),
    { label: 'q1', value: formatStat(stats.q1) },
    { label: 'median', value: formatStat(stats.median) },
    { label: 'q3', value: formatStat(stats.q3) },
    ...(includeWhiskersAndSd ? [{ label: 'whiskerMax', value: formatStat(stats.whiskerMax) }] : []),
    { label: 'max', value: formatStat(stats.max) },
    {
      label: 'mean',
      value: formatStat(stats.mean),
      ...(includeWhiskersAndSd ? { suffix: `(±${formatStat(stats.sd)})` } : {}),
    },
  ];

  return {
    title: categoryLabel,
    subtitle: cohortName,
    subtitleMarker: { color, shape: 'square' },
    sections: [{ rows }],
  };
}
