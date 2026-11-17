/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';
import { MatExpansionModule } from '@angular/material/expansion';
import { ProgressSpinnerComponent } from '@shared/components/progress-spinner.component';

/**
 * Custom expansion panel component with loading state support and adaptive content slots.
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
      background-color: transparent;
    }

    :host(.is-expanded) {
      flex: 1;
      min-height: 0;
    }

    mat-expansion-panel {
      background-color: var(--mat-sys-surface);
      display: flex;
      flex-direction: column;
      flex: 1;
      min-height: 0;
      border-radius: var(--app-radius);
      overflow: hidden;
    }

    mat-panel-title {
      flex: 1;
      min-width: 0;
      margin-right: 8px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    mat-panel-description {
      flex: 0 0 auto;
      margin-right: 8px;
      display: flex;
      align-items: center;
      gap: 4px;
    }

    mat-panel-description:empty {
      display: none;
    }

    ::ng-deep .mat-expansion-panel-content,
    ::ng-deep .mat-expansion-panel-body {
      padding: 0 !important;
      display: flex;
      flex-direction: column;
      flex: 1;
      min-height: 0;
      background-color: var(--mat-sys-surface);
    }

    ::ng-deep .mat-expansion-panel-body > * + * {
      border-top: 1px solid var(--mat-sys-outline-variant);
    }

    ::ng-deep .mat-expansion-panel-body > footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 4px var(--app-island-padding);
      background-color: var(--app-subbar-surface);
      color: var(--mat-sys-on-surface-variant);
      font-size: 11px;
      font-weight: 500;
      line-height: 1.3;
      flex-shrink: 0;
    }

    .scroll-area {
      display: flex;
      flex-direction: column;
      flex: 1;
      min-height: 0;
      overflow-y: auto;
      background-color: var(--mat-sys-surface);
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
        <mat-panel-description><ng-content select="[headerExtra]" /></mat-panel-description>
      </mat-expansion-panel-header>

      <ng-content select="header" />

      <div class="scroll-area">
        @if (loading()) {
          <app-progress-spinner style="margin: auto;" i18n>Loading...</app-progress-spinner>
        } @else {
          <ng-content select="main" />
        }
      </div>

      <ng-content select="footer" />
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
