/*
 * Este fichero forma parte de UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatTabsModule } from '@angular/material/tabs';
import { DatasetStore } from '@core/stores/dataset.store';
import { SessionStore } from '@core/stores/session.store';
import { DashboardStore } from './dashboard.store';
import { ChartToolbarComponent, ChartType } from './main/visual-analysis/chart-toolbar.component';
import { VisualAnalysisComponent } from './main/visual-analysis/visual-analysis.component';
import { NavbarComponent } from './navbar.component';
import { PreferencesComponent } from './preferences.component';
// import { MetricsPanelComponent } from './sidenav/metrics/metrics-panel.component';
import { ParticipantPanelComponent } from './sidenav/participants/participant-panel.component';
import { StatusbarComponent } from './statusbar.component';

/**
 * Componente del dashboard.
 */
@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    NavbarComponent,
    StatusbarComponent,
    MatSidenavModule,
    MatExpansionModule,
    MatTabsModule,
    ParticipantPanelComponent,
    // MetricsPanelComponent,
    ChartToolbarComponent,
    VisualAnalysisComponent,
  ],
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.scss'],
  providers: [DashboardStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardComponent {
  readonly store = inject(DashboardStore);
  readonly session = inject(SessionStore);
  readonly dataset = inject(DatasetStore);

  readonly chartType = signal<ChartType>('stacked-bar');

  private readonly dialog = inject(MatDialog);

  onOpenPreferences(): void {
    this.dialog.open(PreferencesComponent, {
      width: '460px',
      maxWidth: '95vw',
      panelClass: 'window-dialog',
    });
  }

  /**
   * Sincroniza y guarda el estado actual del dataset en el servidor.
   */
  save(): void {}
}
