/*
 * Este fichero forma parte de UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { ChangeDetectionStrategy, Component, model, signal } from '@angular/core';
import { MatTabsModule } from '@angular/material/tabs';
import { ChartToolbarComponent, ChartType } from './chart-toolbar.component';
import { VisualAnalysisComponent } from './visual-analysis.component';

@Component({
  selector: 'app-workspace',
  standalone: true,
  imports: [MatTabsModule, VisualAnalysisComponent, ChartToolbarComponent],
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      height: 100%;
    }

    ::ng-deep .mat-mdc-tab {
      min-width: 0 !important;
      padding: 0 8px !important;
    }

    ::ng-deep .mdc-tab__text-label {
      font-size: 12px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    /* Contenedor para alinear la barra de herramientas y el contenido */
    .tab-content-wrapper {
      display: flex;
      flex-direction: column;
      height: 100%;
    }

    /* Asegura que el contenido del visual analysis ocupe el resto del espacio */
    app-visual-analysis {
      flex: 1;
      overflow: auto;
    }
  `,
  template: `
    <mat-tab-group [(selectedIndex)]="tabIndex" animationDuration="0ms">
      <mat-tab i18n-label label="Visual Analysis">
        <div class="tab-content-wrapper">
          <!-- Barra de herramientas inyectada justo debajo de las pestañas -->
          <app-chart-toolbar [(selectedChart)]="chartType" />

          <!-- Contenido del gráfico. Nota: Necesitarás añadir el input [type] a tu app-visual-analysis -->
          <app-visual-analysis [type]="chartType()" />
        </div>
      </mat-tab>
      <mat-tab disabled i18n-label label="Compare"> </mat-tab>
      <mat-tab disabled i18n-label label="Forums"> </mat-tab>
      <mat-tab disabled i18n-label label="Dropout Risk"> </mat-tab>
      <mat-tab disabled i18n-label label="Enrollment"> </mat-tab>
      <mat-tab disabled i18n-label label="Events"> </mat-tab>
      <mat-tab disabled i18n-label label="Clustering"> </mat-tab>
    </mat-tab-group>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WorkspaceComponent {
  readonly tabIndex = model.required<number>();

  // Señal local para mantener el estado del tipo de gráfico seleccionado
  readonly chartType = signal<ChartType>('stacked-bar');
}
