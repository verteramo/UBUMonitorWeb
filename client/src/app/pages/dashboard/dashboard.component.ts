/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { ChangeDetectionStrategy, Component, DestroyRef, inject } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatTabsModule } from '@angular/material/tabs';
import { ShortcutsService } from '@core/services/shortcuts.service';
import { DatasetStore } from '@core/stores/dataset.store';
import { SessionStore } from '@core/stores/session.store';
import { DashboardStore } from './dashboard.store';
import { VisualAnalysisComponent } from './main/visual-analysis/vis.component';
import { VisualAnalysisStore } from './main/visual-analysis/vis.store';
import { NavbarComponent } from './navbar.component';
import { SettingsDialogComponent } from './settings-dialog.component';
import { MetricsPanelComponent } from './sidenav/metrics/metrics-panel.component';
import { MetricsStore } from './sidenav/metrics/metrics.store';
import { MetricComponentsStore } from './sidenav/metrics/tabs/metric-components.component';
import { MetricEventsStore } from './sidenav/metrics/tabs/metric-events.component';
import { MetricModulesStore } from './sidenav/metrics/tabs/metric-modules.component';
import { MetricSectionsStore } from './sidenav/metrics/tabs/metric-sections.component';
import { ParticipantsPanelComponent } from './sidenav/participants/participants-panel.component';
import { ParticipantsStore } from './sidenav/participants/participants.store';
import { StatusbarComponent } from './statusbar.component';

/**
 * Main course dashboard component coordinating navigation, side panels, and analysis tabs.
 */
@Component({
  selector: 'app-dashboard',
  imports: [
    NavbarComponent,
    StatusbarComponent,
    MatSidenavModule,
    MatExpansionModule,
    MatTabsModule,
    ParticipantsPanelComponent,
    VisualAnalysisComponent,
    MetricsPanelComponent,
  ],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
  providers: [
    DashboardStore,
    ParticipantsStore,
    MetricComponentsStore,
    MetricEventsStore,
    MetricSectionsStore,
    MetricModulesStore,
    MetricsStore,
    VisualAnalysisStore,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardComponent {
  readonly store = inject(DashboardStore);
  readonly session = inject(SessionStore);
  readonly dataset = inject(DatasetStore);

  private readonly dialog = inject(MatDialog);
  private readonly shortcutsService = inject(ShortcutsService);
  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    const unregisterSidenav = this.shortcutsService.register('toggleSidenav', () => {
      this.onToggleSidebar();
    });

    const unregisterSettings = this.shortcutsService.register('openSettings', () => {
      this.onOpenSettings();
    });

    this.destroyRef.onDestroy(() => {
      unregisterSidenav();
      unregisterSettings();
    });
  }

  protected onKeyDown(event: KeyboardEvent): void {
    this.shortcutsService.handleKeyDown(event);
  }

  protected onOpenSettings(): void {
    this.dialog.open(SettingsDialogComponent, {
      width: '900px',
      maxWidth: '95vw',
      height: '85vh',
      maxHeight: '85vh',
      panelClass: 'window-dialog',
    });
  }

  /**
   * Synchronizes and persists the current dataset state on the server.
   */
  protected onSave(): void {}

  protected onChangeCourse(): void {
    this.session.clearCourse();
  }

  protected onLogout(): void {
    this.session.logout();
  }

  protected onToggleSidebar(): void {
    this.store.setIsSidenavOpened(!this.store.isSidenavOpened());
  }

  protected onSidenavOpenedChange(isOpened: boolean): void {
    this.store.setIsSidenavOpened(isOpened);
  }
}
