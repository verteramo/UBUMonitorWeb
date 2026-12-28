/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { NgComponentOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  Injector,
  TemplateRef,
  Type,
  afterNextRender,
  computed,
  effect,
  inject,
  linkedSignal,
  signal,
  viewChild,
} from '@angular/core';
import { MetricsStore } from '@pages/dashboard/sidenav/metrics/metrics.store';
import { WorkspaceLayoutComponent } from '@shared/components/workspace-layout.component';
import { VisToolbarComponent } from './toolbar/vis-toolbar.component';
import { VisToolbarStore } from './toolbar/vis-toolbar.store';
import { EmptyVisComponent, VisDefinition, VisualizationRegistry } from './vis.config';
import { VisualAnalysisStore } from './vis.store';

/*********************************************************************
 * Types
 ********************************************************************/

/* Dynamic component class and bound inputs rendered in the workspace outlet. */
type ActiveOutletState = {
  component: Type<unknown>;
  inputs: Record<string, unknown>;
};

/* Optional contract exposed by visualizations projecting custom toolbar controls. */
type VisualizationWithControls = {
  controlsTemplate?: () => TemplateRef<unknown> | undefined;
};

/*********************************************************************
 * Component
 ********************************************************************/

/**
 * Visual analysis workspace container coordinating the visualization selector toolbar,
 * projected chart-specific controls, and the dynamic visualization island.
 */
@Component({
  selector: 'app-visual-analysis',
  standalone: true,
  imports: [NgComponentOutlet, WorkspaceLayoutComponent, VisToolbarComponent],
  providers: [VisToolbarStore],
  styles: `
    :host {
      display: flex;
      flex: 1;
      min-width: 0;
      min-height: 0;
    }
  `,
  template: `
    <app-workspace-layout
      [empty]="!visualAnalysisStore.hasData()"
      [emptyIcon]="emptyStateIcon()"
      [emptyMessage]="emptyStateMessage()"
    >
      <app-vis-toolbar
        workspaceToolbar
        [(selectedVisualization)]="selectedVisualizationId"
        [courseId]="visualAnalysisStore.courseId()"
        [category]="metricsStore.category()"
        [timeGrouping]="visualAnalysisStore.timeGrouping()"
        [startDate]="visualAnalysisStore.startDate()"
        [endDate]="visualAnalysisStore.endDate()"
        [minDate]="visualAnalysisStore.minDate()"
        [maxDate]="visualAnalysisStore.maxDate()"
        [hasCustomDateRange]="visualAnalysisStore.dateRange() !== null"
        [options]="visualAnalysisStore.options()"
        [disabled]="!visualAnalysisStore.hasActiveSelection()"
        [extraControls]="activeChartControls()"
        (timeGroupingChange)="visualAnalysisStore.setTimeGrouping($event)"
        (startDateChange)="visualAnalysisStore.setStartDate($event)"
        (endDateChange)="visualAnalysisStore.setEndDate($event)"
        (clearDateRange)="visualAnalysisStore.setDateRange(null)"
      />

      @if (resolvedOutlet(); as outlet) {
        <ng-container *ngComponentOutlet="outlet.component; inputs: outlet.inputs" />
      }
    </app-workspace-layout>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VisualAnalysisComponent {
  protected readonly visualAnalysisStore = inject(VisualAnalysisStore);
  protected readonly metricsStore = inject(MetricsStore);
  private readonly injector = inject(Injector);

  private readonly visOutlet = viewChild(NgComponentOutlet);

  /** Optional chart-specific action template exposed by the active dynamic visualization. */
  protected readonly activeChartControls = signal<TemplateRef<unknown> | null>(null);

  /** Visualization definitions compatible with the active metric category. */
  protected readonly availableVisualizations = computed<readonly VisDefinition[]>(() => {
    const category = this.metricsStore.category();
    return VisualizationRegistry.filter((item) => item.categories.includes(category));
  });

  /** Active visualization identifier, hydrated from `sessionStorage` when available. */
  protected readonly selectedVisualizationId = linkedSignal<readonly VisDefinition[], string>({
    source: this.availableVisualizations,
    computation: (available, previous) => {
      const prevId = previous?.value ?? readStoredVisualizationId();
      if (prevId && available.some((item) => item.id === prevId)) {
        return prevId;
      }
      return available[0]?.id ?? '';
    },
  });

  /** Resolved metadata definition for the currently selected visualization. */
  protected readonly activeDefinition = computed<VisDefinition | undefined>(() => {
    const id = this.selectedVisualizationId();
    return this.availableVisualizations().find((item) => item.id === id);
  });

  /** Dynamic component class and bound inputs rendered in the workspace island. */
  protected readonly resolvedOutlet = computed<ActiveOutletState | null>(() => {
    const definition = this.activeDefinition();
    if (!definition || !this.visualAnalysisStore.hasData()) {
      return null;
    }

    const isPlaceholder = definition.component === EmptyVisComponent;
    return {
      component: definition.component,
      inputs:
        !isPlaceholder && definition.buildInputs
          ? definition.buildInputs(this.visualAnalysisStore.queryContext())
          : {},
    };
  });

  /** Contextual icon displayed when the workspace has no data to render. */
  protected readonly emptyStateIcon = computed(() => {
    if (this.visualAnalysisStore.effectiveParticipantIds().size === 0) {
      return 'person_off';
    }
    if (this.visualAnalysisStore.effectiveMetricIds().size === 0) {
      return 'checklist';
    }
    return 'bar_chart';
  });

  /** Contextual empty-state message explaining why no visualization is shown. */
  protected readonly emptyStateMessage = computed(() => {
    if (this.visualAnalysisStore.effectiveParticipantIds().size === 0) {
      return $localize`:@@dashboard.selectAtLeastOne:Select at least one participant to display visualizations.`;
    }
    if (this.visualAnalysisStore.effectiveMetricIds().size === 0) {
      return $localize`:@@dashboard.selectAtLeastOne2:Select at least one metric to display visualizations.`;
    }
    return $localize`:@@dashboard.thereAreNoRecords:There are no records for the current selection.`;
  });

  constructor() {
    effect(() => {
      const outletState = this.resolvedOutlet();
      const outletDirective = this.visOutlet();

      if (!outletState || !outletDirective) {
        this.activeChartControls.set(null);
        return;
      }

      afterNextRender(
        () => {
          const instance = outletDirective.componentInstance as
            VisualizationWithControls | undefined;
          this.activeChartControls.set(instance?.controlsTemplate?.() ?? null);
        },
        { injector: this.injector },
      );
    });
  }
}

function readStoredVisualizationId(): string | undefined {
  try {
    const raw = sessionStorage.getItem('vis-toolbar');
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as { selectedVisualizationId?: unknown };
    return typeof parsed.selectedVisualizationId === 'string'
      ? parsed.selectedVisualizationId
      : undefined;
  } catch {
    return undefined;
  }
}
