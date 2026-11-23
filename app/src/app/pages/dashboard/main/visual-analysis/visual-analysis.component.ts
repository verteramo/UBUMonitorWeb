/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { NgComponentOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  Type,
  computed,
  effect,
  inject,
  linkedSignal,
  signal,
} from '@angular/core';
import { MetricsStore } from '@pages/dashboard/sidenav/metrics/metrics.store';
import { WorkspaceLayoutComponent } from '@shared/components/workspace-layout.component';
import { VisualAnalysisStore } from './visual-analysis.store';
import { VisualizationToolbarComponent } from './visualization-toolbar.component';
import { VisualizationDefinition, VisualizationRegistry } from './visualization.config';

type ActiveOutletState = {
  component: Type<unknown>;
  inputs: Record<string, unknown>;
};

/**
 * Visual analysis workspace container coordinating the visualization selector toolbar
 * and the dynamic visualization island.
 */
@Component({
  selector: 'app-visual-analysis',
  standalone: true,
  imports: [NgComponentOutlet, WorkspaceLayoutComponent, VisualizationToolbarComponent],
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
      <app-visualization-toolbar
        workspaceToolbar
        [disabled]="!visualAnalysisStore.hasData()"
        [(selectedVisualization)]="selectedVisualizationId"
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
  private readonly metricsStore = inject(MetricsStore);

  protected readonly availableVisualizations = computed<readonly VisualizationDefinition[]>(() => {
    const category = this.metricsStore.category();
    return VisualizationRegistry.filter((item) => item.categories.includes(category));
  });

  protected readonly selectedVisualizationId = linkedSignal<
    readonly VisualizationDefinition[],
    string
  >({
    source: this.availableVisualizations,
    computation: (available, previous) => {
      const prevId = previous?.value;
      if (prevId && available.some((item) => item.id === prevId)) {
        return prevId;
      }
      return available[0]?.id ?? '';
    },
  });

  protected readonly activeDefinition = computed<VisualizationDefinition | undefined>(() => {
    const id = this.selectedVisualizationId();
    return this.availableVisualizations().find((item) => item.id === id);
  });

  private readonly loadedComponent = signal<{
    definitionId: string;
    component: Type<unknown>;
  } | null>(null);

  protected readonly resolvedOutlet = computed<ActiveOutletState | null>(() => {
    const definition = this.activeDefinition();
    const loaded = this.loadedComponent();
    if (!definition || !loaded || loaded.definitionId !== definition.id) {
      return null;
    }

    return {
      component: loaded.component,
      inputs: definition.buildInputs ? definition.buildInputs(this.visualAnalysisStore) : {},
    };
  });

  protected readonly emptyStateIcon = computed(() => {
    if (this.visualAnalysisStore.effectiveParticipantIds().size === 0) {
      return 'person_off';
    }
    if (this.visualAnalysisStore.effectiveMetricIds().size === 0) {
      return 'checklist';
    }
    return 'bar_chart';
  });

  protected readonly emptyStateMessage = computed(() => {
    if (this.visualAnalysisStore.effectiveParticipantIds().size === 0) {
      return $localize`Select at least one participant to display visualizations.`;
    }
    if (this.visualAnalysisStore.effectiveMetricIds().size === 0) {
      return $localize`Select at least one metric to display visualizations.`;
    }
    return $localize`There are no records for the current selection.`;
  });

  constructor() {
    effect((onCleanup) => {
      const definition = this.activeDefinition();
      if (!definition) {
        this.loadedComponent.set(null);
        return;
      }

      let cancelled = false;
      onCleanup(() => {
        cancelled = true;
      });

      void definition.loadComponent().then((component) => {
        if (!cancelled) {
          this.loadedComponent.set({
            definitionId: definition.id,
            component,
          });
        }
      });
    });
  }
}
