/*
 * Este fichero forma parte de UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { Component, computed, inject, model } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { UserPreferencesStore } from '@core/stores/user-preferences.store';

export type ChartType = 'stacked-bar' | 'cluster-bar' | 'line' | 'area' | 'pie' | 'scatter';

@Component({
  selector: 'app-chart-toolbar',
  standalone: true,
  imports: [MatButtonModule, MatIconModule, MatTooltipModule],
  template: `
    <div class="toolbar-container">
      <div class="chart-options">
        @for (chart of chartOptions; track chart.id) {
          <button
            mat-button
            class="toolbar-btn"
            [class.active]="selectedChart() === chart.id"
            (click)="selectedChart.set(chart.id)"
            [matTooltip]="chart.label"
            matTooltipPosition="above"
          >
            <!-- Ahora evaluamos señales computadas -->
            @if (showIcon()) {
              <mat-icon>{{ chart.icon }}</mat-icon>
            }
            @if (showText()) {
              <span class="btn-label">{{ chart.label }}</span>
            }
          </button>
        }
      </div>
    </div>
  `,
  styles: `
    .toolbar-container {
      display: flex;
      align-items: center;
      padding: 0 16px;
      background-color: transparent;
      border-bottom: 1px solid var(--mat-sys-outline-variant, rgba(0, 0, 0, 0.12));
      height: 48px;
      overflow-x: auto;
    }

    .chart-options {
      display: flex;
      gap: 4px;
    }

    .toolbar-btn {
      display: flex;
      align-items: center;
      justify-content: center;
      height: 36px;
      border-radius: 4px;
      padding: 0 12px;
      color: var(--mat-sys-on-surface);

      mat-icon {
        margin-right: 4px;
      }

      &:has(span) mat-icon {
        margin-right: 8px;
      }
      &:not(:has(span)) mat-icon {
        margin-right: 0;
      }

      .btn-label {
        font-size: 13px;
        font-weight: 500;
        white-space: nowrap;
      }

      &.active {
        background-color: var(--mat-sys-primary-container, rgba(0, 0, 0, 0.08));
        color: var(--mat-sys-on-primary-container, inherit);
      }
    }
  `,
})
export class ChartToolbarComponent {
  readonly preferencesStore = inject(UserPreferencesStore);
  readonly selectedChart = model<ChartType>('stacked-bar');

  readonly chartOptions: { id: ChartType; icon: string; label: string }[] = [
    { id: 'stacked-bar', icon: 'stacked_bar_chart', label: $localize`Stacked Bar` },
    { id: 'cluster-bar', icon: 'bar_chart', label: $localize`Cluster Bar` },
    { id: 'line', icon: 'show_chart', label: $localize`Line` },
    { id: 'area', icon: 'area_chart', label: $localize`Area` },
    { id: 'pie', icon: 'pie_chart', label: $localize`Pie` },
    { id: 'scatter', icon: 'scatter_plot', label: $localize`Scatter` },
  ];

  // Convertimos los métodos en señales reactivas derivadas
  readonly showIcon = computed(() => {
    const style = this.preferencesStore.toolbarStyle();
    return style === 'icon' || style === 'both';
  });

  readonly showText = computed(() => {
    const style = this.preferencesStore.toolbarStyle();
    return style === 'text' || style === 'both';
  });
}
