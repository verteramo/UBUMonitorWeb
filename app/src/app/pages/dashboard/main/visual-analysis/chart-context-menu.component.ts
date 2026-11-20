// /*
//  * This file is part of UBUMonitorWeb.
//  *
//  * @author Marcelo Verteramo Pérsico
//  */

// import {
//   ChangeDetectionStrategy,
//   Component,
//   computed,
//   input,
//   model,
//   signal,
//   viewChild,
// } from '@angular/core';
// import { MatDividerModule } from '@angular/material/divider';
// import { MatIconModule } from '@angular/material/icon';
// import { MatMenuModule, MatMenuTrigger } from '@angular/material/menu';
// import {
//   CHART_COLOR_PALETTES,
//   ChartDisplayOptions,
//   DEFAULT_CHART_DISPLAY_OPTIONS,
//   LegendPosition,
//   resolveColorScheme,
// } from './config/chart-display.types';

// /**
//  * Context menu component for configuring chart legend, axes, gridlines, and color palettes.
//  */
// @Component({
//   selector: 'app-chart-context-menu',
//   standalone: true,
//   imports: [MatMenuModule, MatIconModule, MatDividerModule],
//   styles: `
//     :host {
//       display: contents;
//     }

//     .context-menu-trigger {
//       position: fixed;
//       width: 0;
//       height: 0;
//       pointer-events: none;
//     }

//     .check-active {
//       color: var(--mat-sys-primary) !important;
//     }

//     .palette-item {
//       display: inline-flex;
//       align-items: center;
//       justify-content: space-between;
//       gap: 12px;
//       width: 100%;
//     }

//     .palette-swatches {
//       display: inline-flex;
//       gap: 3px;
//     }

//     .swatch {
//       width: 12px;
//       height: 12px;
//       border-radius: 3px;
//       border: 1px solid rgba(0, 0, 0, 0.18);
//     }

//     .custom-colors-panel {
//       display: flex;
//       flex-direction: column;
//       gap: 6px;
//       padding: 6px 8px 4px;
//       font-size: 12.5px;
//       color: var(--mat-sys-on-surface);
//     }

//     .color-picker-row {
//       display: flex;
//       align-items: center;
//       justify-content: space-between;
//       gap: 12px;
//       cursor: pointer;

//       input[type='color'] {
//         width: 26px;
//         height: 20px;
//         padding: 0;
//         border: 1px solid var(--mat-sys-outline-variant);
//         border-radius: var(--app-radius-sm, 4px);
//         background: transparent;
//         cursor: pointer;
//       }
//     }

//     ::ng-deep .mat-mdc-menu-panel.app-window-menu {
//       min-width: 156px !important;
//       max-width: 260px !important;
//       background-color: var(--mat-sys-surface-container-high) !important;
//       color: var(--mat-sys-on-surface) !important;
//       border: 1px solid
//         color-mix(in srgb, var(--mat-sys-outline) 45%, var(--mat-sys-outline-variant)) !important;
//       border-radius: var(--app-radius, 6px) !important;
//       box-shadow:
//         0 6px 18px rgba(0, 0, 0, 0.18),
//         0 1px 4px rgba(0, 0, 0, 0.1) !important;

//       .mat-mdc-menu-content {
//         padding: 4px !important;
//       }

//       .menu-header {
//         padding: 5px 8px 6px;
//         font-size: 11px;
//         font-weight: 600;
//         letter-spacing: 0.4px;
//         line-height: 1.2;
//         text-transform: uppercase;
//         color: var(--mat-sys-on-surface-variant);
//         white-space: nowrap;
//         overflow: hidden;
//         text-overflow: ellipsis;
//         user-select: none;
//       }

//       mat-divider {
//         margin: 2px 4px 4px !important;
//         border-top-color: var(--mat-sys-outline-variant) !important;
//       }

//       .mat-mdc-menu-item {
//         min-height: 30px !important;
//         height: 30px !important;
//         padding: 0 8px !important;
//         margin: 1px 0 !important;
//         border-radius: var(--app-radius-sm, 4px) !important;
//         font-size: 13px !important;
//         line-height: 1.2 !important;

//         .mat-mdc-menu-item-text {
//           display: flex;
//           align-items: center;
//           width: 100%;
//           font-size: 13px;
//           line-height: 1.2;
//         }

//         .mat-icon {
//           font-size: 17px !important;
//           width: 17px !important;
//           height: 17px !important;
//           margin-right: 8px !important;
//           color: var(--mat-sys-on-surface-variant);
//         }
//       }
//     }
//   `,
//   template: `
//     <div
//       class="context-menu-trigger"
//       [style.left.px]="menuPosition().x"
//       [style.top.px]="menuPosition().y"
//       [matMenuTriggerFor]="mainMenu"
//     ></div>

//     <mat-menu #mainMenu="matMenu" class="app-window-menu">
//       <button mat-menu-item (click)="toggleFlag('showLegend')">
//         <mat-icon [class.check-active]="options().showLegend">
//           {{ options().showLegend ? 'check' : '' }}
//         </mat-icon>
//         <span>{{ legendLabel }}</span>
//       </button>

//       <button mat-menu-item (click)="toggleFlag('showAxisTitles')">
//         <mat-icon [class.check-active]="options().showAxisTitles">
//           {{ options().showAxisTitles ? 'check' : '' }}
//         </mat-icon>
//         <span>{{ axisTitlesLabel }}</span>
//       </button>

//       <button mat-menu-item (click)="toggleDataLabels()">
//         <mat-icon [class.check-active]="resolvedDataLabels()">
//           {{ resolvedDataLabels() ? 'check' : '' }}
//         </mat-icon>
//         <span>{{ dataLabelsLabel }}</span>
//       </button>

//       <button mat-menu-item (click)="toggleFlag('showGridLines')">
//         <mat-icon [class.check-active]="options().showGridLines">
//           {{ options().showGridLines ? 'check' : '' }}
//         </mat-icon>
//         <span>{{ gridLinesLabel }}</span>
//       </button>

//       <mat-divider />

//       <button
//         mat-menu-item
//         [matMenuTriggerFor]="legendPositionMenu"
//         [disabled]="!options().showLegend"
//       >
//         <mat-icon>open_with</mat-icon>
//         <span>{{ legendPositionLabel }}</span>
//       </button>

//       <button mat-menu-item [matMenuTriggerFor]="colorsMenu">
//         <mat-icon>palette</mat-icon>
//         <span>{{ colorsLabel }}</span>
//       </button>

//       <mat-divider />

//       <button mat-menu-item (click)="reset()">
//         <mat-icon>restart_alt</mat-icon>
//         <span>{{ resetViewLabel }}</span>
//       </button>
//     </mat-menu>

//     <mat-menu #legendPositionMenu="matMenu" class="app-window-menu">
//       <div class="menu-header">{{ legendPositionLabel }}</div>
//       <mat-divider />
//       @for (pos of legendPositions; track pos.id) {
//         <button mat-menu-item (click)="setLegendPosition(pos.id)">
//           <mat-icon [class.check-active]="options().legendPosition === pos.id">
//             {{ options().legendPosition === pos.id ? 'check' : '' }}
//           </mat-icon>
//           <span>{{ pos.label }}</span>
//         </button>
//       }
//     </mat-menu>

//     <mat-menu #colorsMenu="matMenu" class="app-window-menu">
//       <div class="menu-header">{{ colorsLabel }}</div>
//       <mat-divider />
//       @for (palette of colorPalettes; track palette.id) {
//         <button mat-menu-item (click)="selectPalette(palette.id)">
//           <mat-icon [class.check-active]="options().paletteId === palette.id">
//             {{ options().paletteId === palette.id ? 'check' : '' }}
//           </mat-icon>
//           <span class="palette-item">
//             <span>{{ palette.label }}</span>
//             <span class="palette-swatches">
//               <span class="swatch" [style.background-color]="palette.colors[0]"></span>
//               <span class="swatch" [style.background-color]="palette.colors[1]"></span>
//             </span>
//           </span>
//         </button>
//       }

//       <mat-divider />

//       <div class="custom-colors-panel" (click)="$event.stopPropagation()">
//         <label class="color-picker-row">
//           <span>{{ primaryColorLabel }}</span>
//           <input
//             type="color"
//             [value]="primaryColor()"
//             (input)="setCustomColor('primaryColor', $any($event.target).value)"
//           />
//         </label>

//         <label class="color-picker-row">
//           <span>{{ secondaryColorLabel }}</span>
//           <input
//             type="color"
//             [value]="secondaryColor()"
//             (input)="setCustomColor('secondaryColor', $any($event.target).value)"
//           />
//         </label>
//       </div>
//     </mat-menu>
//   `,
//   changeDetection: ChangeDetectionStrategy.OnPush,
// })
// export class ChartContextMenuComponent {
//   protected readonly legendLabel = $localize`Legend`;
//   protected readonly axisTitlesLabel = $localize`Axis titles`;
//   protected readonly dataLabelsLabel = $localize`Data labels`;
//   protected readonly gridLinesLabel = $localize`Grid lines`;
//   protected readonly legendPositionLabel = $localize`Legend position`;
//   protected readonly colorsLabel = $localize`Colors`;
//   protected readonly resetViewLabel = $localize`Reset view`;
//   protected readonly primaryColorLabel = $localize`Primary color`;
//   protected readonly secondaryColorLabel = $localize`Secondary color`;

//   readonly options = model.required<ChartDisplayOptions>();
//   readonly defaultDataLabels = input(false);

//   private readonly contextMenuTrigger = viewChild.required(MatMenuTrigger);

//   protected readonly menuPosition = signal({ x: 0, y: 0 });
//   protected readonly colorPalettes = CHART_COLOR_PALETTES;
//   protected readonly legendPositions: { id: LegendPosition; label: string }[] = [
//     { id: 'top', label: $localize`Top` },
//     { id: 'bottom', label: $localize`Bottom` },
//     { id: 'left', label: $localize`Left` },
//     { id: 'right', label: $localize`Right` },
//   ];

//   private readonly colorScheme = computed(() => resolveColorScheme(this.options()));

//   protected readonly primaryColor = computed(
//     () => this.colorScheme().colors[0] ?? this.options().primaryColor,
//   );

//   protected readonly secondaryColor = computed(
//     () => this.colorScheme().colors[1] ?? this.options().secondaryColor,
//   );

//   protected readonly resolvedDataLabels = computed(
//     () => this.options().showDataLabels ?? this.defaultDataLabels(),
//   );

//   open(x: number, y: number): void {
//     this.menuPosition.set({ x, y });
//     this.contextMenuTrigger().openMenu();
//   }

//   protected toggleFlag(key: 'showLegend' | 'showAxisTitles' | 'showGridLines'): void {
//     this.options.update((prev) => ({
//       ...prev,
//       [key]: !prev[key],
//     }));
//   }

//   protected toggleDataLabels(): void {
//     const nextValue = !this.resolvedDataLabels();
//     this.options.update((prev) => ({
//       ...prev,
//       showDataLabels: nextValue,
//     }));
//   }

//   protected setLegendPosition(legendPosition: LegendPosition): void {
//     this.options.update((prev) => ({
//       ...prev,
//       legendPosition,
//     }));
//   }

//   protected selectPalette(paletteId: string): void {
//     const preset = CHART_COLOR_PALETTES.find((p) => p.id === paletteId);
//     if (!preset) {
//       return;
//     }
//     this.options.update((prev) => ({
//       ...prev,
//       paletteId: preset.id,
//       primaryColor: preset.colors[0] ?? prev.primaryColor,
//       secondaryColor: preset.colors[1] ?? prev.secondaryColor,
//     }));
//   }

//   protected setCustomColor(key: 'primaryColor' | 'secondaryColor', hex: string): void {
//     this.options.update((prev) => ({
//       ...prev,
//       paletteId: 'custom',
//       [key]: hex,
//     }));
//   }

//   protected reset(): void {
//     this.options.set({ ...DEFAULT_CHART_DISPLAY_OPTIONS });
//   }
// }
