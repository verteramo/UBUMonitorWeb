/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { ChangeDetectionStrategy, Component, inject, output } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { VisToolbarStore } from './vis-toolbar.store';

/**
 * Upper row of the visual analysis toolbar displaying visualization selectors
 * grouped by analytical purpose.
 */
@Component({
  selector: 'app-vis-buttonbar',
  standalone: true,
  imports: [MatIconModule, MatTooltipModule],
  styles: `
    :host {
      display: flex;
      align-items: stretch;
      flex-wrap: wrap;
      gap: 10px;
    }

    .toolbar-group {
      display: flex;
      flex-direction: column;
      gap: 3px;
      flex-shrink: 0;

      &:not(:last-of-type) {
        padding-right: 10px;
        border-right: 1px solid var(--mat-sys-outline-variant);
      }
    }

    .group-label {
      padding-inline: 2px;
      transition:
        color 140ms ease,
        opacity 140ms ease;

      &.active {
        color: var(--app-selection-accent);
        opacity: 1;
      }
    }

    .group-buttons {
      display: inline-flex;
      align-items: center;
      gap: 3px;
    }

    .visualization-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 28px;
      height: 25px;
      padding: 0;
      box-sizing: border-box;
      border-radius: var(--app-radius-sm);
      border: 1px solid transparent;
      background-color: transparent;
      color: var(--mat-sys-on-surface-variant);
      cursor: pointer;
      transition:
        background-color 140ms ease,
        color 140ms ease,
        border-color 140ms ease;

      mat-icon {
        font-size: 16px;
        width: 16px;
        height: 16px;
        line-height: 16px;
      }

      &:disabled {
        cursor: default;
        pointer-events: none;
      }

      &:focus-visible {
        outline: 2px solid var(--app-selection-accent);
        outline-offset: 1px;
      }

      &:hover:not(.active):not(:disabled) {
        background-color: var(--mat-sys-surface-container);
        border-color: var(--mat-sys-outline-variant);
        color: var(--mat-sys-on-surface);
      }

      &.active {
        background-color: var(--mat-sys-surface);
        border-color: var(--app-selection-border);
        color: var(--app-selection-accent);
      }
    }
  `,
  template: `
    @let isDisabled = toolbarStore.disabled();
    @let currentId = toolbarStore.selectedVisualization();

    @for (group of toolbarStore.toolbarGroups(); track group.id) {
      <div class="toolbar-group" role="group" [attr.aria-label]="group.label">
        <span class="app-eyebrow-label group-label" [class.active]="!isDisabled && group.isActive">
          {{ group.label }}
        </span>

        <div class="group-buttons">
          @for (visualization of group.options; track visualization.id) {
            <button
              type="button"
              class="visualization-btn"
              [disabled]="isDisabled"
              [class.active]="!isDisabled && currentId === visualization.id"
              [attr.aria-pressed]="!isDisabled && currentId === visualization.id"
              [attr.aria-label]="visualization.label"
              [matTooltip]="visualization.label"
              [matTooltipDisabled]="isDisabled"
              (click)="onSelectVisualization(visualization.id)"
            >
              <mat-icon aria-hidden="true">{{ visualization.icon }}</mat-icon>
            </button>
          }
        </div>
      </div>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VisButtonbarComponent {
  protected readonly toolbarStore = inject(VisToolbarStore);

  /** Emitted when the user selects a visualization button. */
  readonly visualizationSelect = output<string>();

  /** Updates the active visualization in the toolbar store and notifies the host. */
  protected onSelectVisualization(visualizationId: string): void {
    if (this.toolbarStore.disabled()) return;

    this.toolbarStore.selectVisualization(visualizationId);
    this.visualizationSelect.emit(visualizationId);
  }
}
