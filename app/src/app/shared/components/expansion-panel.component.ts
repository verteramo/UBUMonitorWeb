/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';
import { MatExpansionModule } from '@angular/material/expansion';
import { ProgressSpinnerComponent } from '@shared/components/progress-spinner.component';

/**
 * Custom expansion panel component with loading state support and adaptive layout.
 */
@Component({
  selector: 'app-expansion-panel',
  standalone: true,
  imports: [MatExpansionModule, ProgressSpinnerComponent],
  host: {
    '[class.is-expanded]': 'expanded()',
  },
  styles: `
    :host {
      display: flex;
      flex-direction: column;
    }

    :host(.is-expanded) {
      flex: 1;
      min-height: 0;
    }

    .scroll-area {
      display: flex;
      flex-direction: column;
      flex: 1;
      min-height: 0;
      overflow-y: auto;
    }
  `,
  template: `
    <mat-expansion-panel
      [expanded]="expanded()"
      (opened)="expanded.set(true)"
      (closed)="expanded.set(false)"
    >
      <mat-expansion-panel-header class="primary-container-surface">
        <mat-panel-title i18n>{{ title() }}</mat-panel-title>
      </mat-expansion-panel-header>

      <ng-content select="header" />

      <div class="scroll-area">
        @if (loading()) {
          <app-progress-spinner style="margin: auto;" i18n>Loading...</app-progress-spinner>
        } @else {
          <ng-content select="main" />
        }
      </div>
    </mat-expansion-panel>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExpansionPanelComponent {
  /** Descriptive title displayed in the panel header. */
  readonly title = input.required<string>();

  /** Indicates whether the panel is expanded or collapsed. */
  readonly expanded = model.required<boolean>();

  /** Indicates whether the panel content is currently loading. */
  readonly loading = input.required<boolean>();
}
