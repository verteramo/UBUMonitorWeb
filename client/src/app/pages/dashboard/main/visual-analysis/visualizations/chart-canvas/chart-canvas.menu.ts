/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { ChangeDetectionStrategy, Component, inject, input, viewChild } from '@angular/core';
import { MatDividerModule } from '@angular/material/divider';
import { MatIconModule } from '@angular/material/icon';
import { MatMenu, MatMenuModule } from '@angular/material/menu';
import { VisualizationExportHandler } from '@shared/models/visualization-export.model';
import { CHART_COLOR_PALETTES, LegendPosition } from './chart-canvas.config';
import { ChartCanvasStore } from './chart-canvas.store';

/*********************************************************************
 * Component
 ********************************************************************/

/**
 * Contextual right-click menu for customizing chart display options, legend placement,
 * color palettes, and export actions backed by the host {@link ChartCanvasStore}.
 */
@Component({
  selector: 'app-chart-canvas-menu',
  standalone: true,
  imports: [MatDividerModule, MatIconModule, MatMenuModule],
  styles: `
    .submenu-chevron {
      font-size: 16px;
      width: 16px;
      height: 16px;
      line-height: 16px;
      margin-inline-end: -4px;
      color: var(--mat-sys-on-surface-variant);
    }

    ::ng-deep .app-window-menu .mat-mdc-menu-submenu-icon {
      display: none !important;
    }

    .chart-canvas-palette-swatches {
      display: inline-flex;
      align-items: center;
      gap: 3px;
    }

    .chart-canvas-palette-swatch {
      width: 10px;
      height: 10px;
      border-radius: 50%;
      border: 1px solid rgba(0, 0, 0, 0.22);
    }

    .chart-canvas-custom-colors {
      display: flex;
      flex-direction: column;
      gap: 6px;
      padding: 6px 14px 4px;
    }

    .chart-canvas-color-row {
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
    <mat-menu #displayMenu="matMenu" class="app-window-menu">
      <div class="menu-header" i18n="@@dashboard.display">Display</div>
      <mat-divider />

      <button
        mat-menu-item
        role="menuitemcheckbox"
        [attr.aria-checked]="chartStore.displayOptions().showLegend"
        (click)="chartStore.toggleOption('showLegend')"
      >
        <span class="menu-item-row">
          <span i18n="@@dashboard.legend">Legend</span>
          @if (chartStore.displayOptions().showLegend) {
            <mat-icon class="menu-item-check" aria-hidden="true">check</mat-icon>
          }
        </span>
      </button>

      <button
        mat-menu-item
        role="menuitemcheckbox"
        [attr.aria-checked]="chartStore.displayOptions().showAxisTitles"
        (click)="chartStore.toggleOption('showAxisTitles')"
      >
        <span class="menu-item-row">
          <span i18n="@@dashboard.axisTitles">Axis titles</span>
          @if (chartStore.displayOptions().showAxisTitles) {
            <mat-icon class="menu-item-check" aria-hidden="true">check</mat-icon>
          }
        </span>
      </button>

      <button
        mat-menu-item
        role="menuitemcheckbox"
        [attr.aria-checked]="chartStore.displayOptions().showDataLabels"
        (click)="chartStore.toggleOption('showDataLabels')"
      >
        <span class="menu-item-row">
          <span i18n="@@dashboard.dataLabels">Data labels</span>
          @if (chartStore.displayOptions().showDataLabels) {
            <mat-icon class="menu-item-check" aria-hidden="true">check</mat-icon>
          }
        </span>
      </button>

      <button
        mat-menu-item
        role="menuitemcheckbox"
        [attr.aria-checked]="chartStore.displayOptions().showGridLines"
        (click)="chartStore.toggleOption('showGridLines')"
      >
        <span class="menu-item-row">
          <span i18n="@@dashboard.gridLines">Grid lines</span>
          @if (chartStore.displayOptions().showGridLines) {
            <mat-icon class="menu-item-check" aria-hidden="true">check</mat-icon>
          }
        </span>
      </button>

      <mat-divider />

      <button mat-menu-item [matMenuTriggerFor]="legendPosMenu">
        <span class="menu-item-row">
          <span i18n="@@common.legendPosition">Legend position</span>
          <mat-icon class="submenu-chevron" aria-hidden="true">chevron_right</mat-icon>
        </span>
      </button>

      <button mat-menu-item [matMenuTriggerFor]="paletteMenu">
        <span class="menu-item-row">
          <span i18n="@@common.colorPalette">Color palette</span>
          <mat-icon class="submenu-chevron" aria-hidden="true">chevron_right</mat-icon>
        </span>
      </button>

      @if (exportHandler(); as handler) {
        <mat-divider />

        <button mat-menu-item [matMenuTriggerFor]="exportSubMenu">
          <span class="menu-item-row">
            <span i18n="@@common.export">Export</span>
            <mat-icon class="submenu-chevron" aria-hidden="true">chevron_right</mat-icon>
          </span>
        </button>
      }

      <mat-divider />

      <button mat-menu-item (click)="chartStore.resetOptions()">
        <span i18n="@@dashboard.resetDefaults">Reset defaults</span>
      </button>
    </mat-menu>

    <mat-menu #legendPosMenu="matMenu" class="app-window-menu">
      <div class="menu-header" i18n="@@common.legendPosition">Legend position</div>
      <mat-divider />

      @for (pos of legendPositions; track pos.id) {
        <button
          mat-menu-item
          role="menuitemradio"
          [attr.aria-checked]="chartStore.displayOptions().legendPosition === pos.id"
          (click)="chartStore.setLegendPosition(pos.id)"
        >
          <span class="menu-item-row">
            <span>{{ pos.label }}</span>
            @if (chartStore.displayOptions().legendPosition === pos.id) {
              <mat-icon class="menu-item-check" aria-hidden="true">check</mat-icon>
            }
          </span>
        </button>
      }
    </mat-menu>

    <mat-menu #paletteMenu="matMenu" class="app-window-menu">
      <div class="menu-header" i18n="@@common.colorPalette">Color palette</div>
      <mat-divider />

      @for (palette of palettes; track palette.id) {
        <button
          mat-menu-item
          role="menuitemradio"
          [attr.aria-checked]="chartStore.displayOptions().paletteId === palette.id"
          (click)="chartStore.setPalette(palette.id)"
        >
          <span class="menu-item-row">
            <span>{{ palette.label }}</span>
            <span class="chart-canvas-palette-swatches">
              @for (swatch of palette.colors.slice(0, 4); track swatch) {
                <span class="chart-canvas-palette-swatch" [style.background-color]="swatch"></span>
              }
              @if (chartStore.displayOptions().paletteId === palette.id) {
                <mat-icon class="menu-item-check" aria-hidden="true">check</mat-icon>
              }
            </span>
          </span>
        </button>
      }

      <mat-divider />

      <div class="chart-canvas-custom-colors" (click)="$event.stopPropagation()">
        <label class="chart-canvas-color-row">
          <span i18n="@@dashboard.primaryColor">Primary color</span>
          <input
            type="color"
            [value]="chartStore.displayOptions().primaryColor"
            (input)="chartStore.setCustomColor('primaryColor', $any($event.target).value)"
          />
        </label>
        <label class="chart-canvas-color-row">
          <span i18n="@@dashboard.secondaryColor">Secondary color</span>
          <input
            type="color"
            [value]="chartStore.displayOptions().secondaryColor"
            (input)="chartStore.setCustomColor('secondaryColor', $any($event.target).value)"
          />
        </label>
      </div>
    </mat-menu>

    <mat-menu #exportSubMenu="matMenu" class="app-window-menu">
      <div class="menu-header" i18n="@@common.export">Export</div>
      <mat-divider />

      <button mat-menu-item (click)="exportHandler()?.copyImage()">
        <mat-icon aria-hidden="true">content_copy</mat-icon>
        <span i18n="@@common.copyImage">Copy image</span>
      </button>

      <button mat-menu-item (click)="exportHandler()?.exportFile()">
        <mat-icon aria-hidden="true">save_as</mat-icon>
        <span i18n="@@common.saveAs">Save as...</span>
      </button>

      @if (exportHandler()?.exportDetailedFile) {
        <button mat-menu-item (click)="exportHandler()?.exportDetailedFile?.()">
          <mat-icon aria-hidden="true">splitscreen</mat-icon>
          <span i18n="@@common.saveDetailedAs">Save detailed as...</span>
        </button>
      }
    </mat-menu>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChartCanvasMenuComponent {
  protected readonly chartStore = inject(ChartCanvasStore);

  /** Optional visualization export handler exposed under the contextual `Export` submenu. */
  readonly exportHandler = input<VisualizationExportHandler | null>(null);

  /** Root Material menu reference bound to the chart container context-menu trigger. */
  readonly menu = viewChild.required<MatMenu>('displayMenu');

  protected readonly palettes = CHART_COLOR_PALETTES;
  protected readonly legendPositions: readonly { id: LegendPosition; label: string }[] = [
    { id: 'top', label: $localize`:@@dashboard.top:Top` },
    { id: 'bottom', label: $localize`:@@dashboard.bottom:Bottom` },
    { id: 'left', label: $localize`:@@dashboard.left:Left` },
    { id: 'right', label: $localize`:@@dashboard.right:Right` },
  ];
}
