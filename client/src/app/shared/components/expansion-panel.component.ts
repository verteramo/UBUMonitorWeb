/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';
import { MatExpansionModule } from '@angular/material/expansion';
import { ProgressSpinnerComponent } from '@shared/components/progress-spinner.component';

/**
 * Custom expansion panel component with loading state support, optional left-aligned
 * header subtitle, compact palette-tinted header badges, and adaptive content slots.
 */
@Component({
  selector: 'app-expansion-panel',
  imports: [MatExpansionModule, ProgressSpinnerComponent],
  host: {
    '[class.is-expanded]': 'isExpanded()',
  },
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      background-color: transparent;

      &.is-expanded {
        flex: 1;
        min-height: 0;
      }
    }

    mat-expansion-panel {
      display: flex;
      flex-direction: column;
      flex: 1;
      min-height: 0;
      border-radius: var(--app-radius);
      background-color: var(--mat-sys-surface);
      overflow: hidden;
    }

    mat-panel-title {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      justify-content: center;
      gap: 2px;
      flex: 1;
      min-width: 0;
      margin-right: 6px;
      text-align: left;
    }

    .panel-heading {
      width: 100%;
      text-align: left;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      line-height: 1.2;
    }

    .panel-subtitle {
      width: 100%;
      text-align: left;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      font-size: 10.5px;
      font-weight: 400;
      line-height: 1.2;
      color: color-mix(in srgb, var(--mat-sys-primary) 48%, var(--mat-sys-on-surface-variant));
    }

    mat-panel-description {
      flex: 0 0 auto;
      display: flex;
      align-items: center;
      gap: 4px;
      margin-right: 6px;

      &:empty {
        display: none;
      }
    }

    /* Scoped compact and subtle palette tint for badges placed in the panel header */
    ::ng-deep mat-panel-description app-badge {
      --app-badge-height: 19px;
      --app-badge-padding: 0 5px;
      --app-badge-gap: 3px;
      --app-badge-icon-size: 12px;
      --app-badge-bg: color-mix(in srgb, var(--mat-sys-primary) 7%, var(--mat-sys-surface));
      --app-badge-accent-bg: color-mix(in srgb, var(--mat-sys-primary) 7%, var(--mat-sys-surface));
      --app-badge-accent-border-color: color-mix(in srgb, var(--mat-sys-primary) 18%, transparent);
    }

    ::ng-deep mat-panel-description > button {
      box-sizing: border-box;
      display: inline-flex;
      align-items: center;
      gap: 3px;
      height: 22px;
      padding: 0 6px;
      border-radius: var(--app-radius-sm);
      border: 1px solid var(--app-panel-header-border);
      background-color: var(--mat-sys-surface);
      color: var(--mat-sys-on-surface);
      font-family: inherit;
      font-size: 11px;
      font-weight: 600;
      line-height: 1;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
      cursor: pointer;
      transition:
        background-color 140ms ease,
        border-color 140ms ease;

      &:hover {
        border-color: var(--mat-sys-outline);
        background-color: var(--mat-sys-surface-container-low);
      }

      .mat-icon {
        flex-shrink: 0;
        width: 13px;
        height: 13px;
        font-size: 13px;
        line-height: 13px;
      }
    }

    ::ng-deep .mat-expansion-panel-content,
    ::ng-deep .mat-expansion-panel-body {
      display: flex;
      flex-direction: column;
      flex: 1;
      min-height: 0;
      padding: 0 !important;
      background-color: var(--mat-sys-surface);
    }

    ::ng-deep .mat-expansion-panel-body > * + * {
      border-top: 1px solid var(--mat-sys-outline-variant);
    }

    ::ng-deep .mat-expansion-panel-body > footer {
      flex-shrink: 0;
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
    }

    .scroll-area {
      display: flex;
      flex-direction: column;
      flex: 1;
      min-height: 0;
      overflow-y: auto;
      background-color: var(--mat-sys-surface);
    }

    app-progress-spinner {
      margin: auto;
    }
  `,
  template: `
    <mat-expansion-panel [expanded]="isExpanded()" (opened)="onOpened()" (closed)="onClosed()">
      <mat-expansion-panel-header>
        <mat-panel-title>
          <span class="panel-heading">{{ heading() }}</span>
          @if (subtitle(); as sub) {
            <span class="panel-subtitle">{{ sub }}</span>
          }
        </mat-panel-title>
        <mat-panel-description>
          <ng-content select="[headerExtra]" />
        </mat-panel-description>
      </mat-expansion-panel-header>

      <ng-content select="header" />

      <div class="scroll-area">
        @if (isLoading()) {
          <app-progress-spinner i18n="@@shared.loading">Loading...</app-progress-spinner>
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
  /**
   * Descriptive heading displayed in the panel header (avoids native HTML `title` tooltip inheritance).
   */
  readonly heading = input.required<string>();

  /**
   * Optional subtle secondary subtitle displayed left-aligned beneath the panel heading.
   */
  readonly subtitle = input<string>();

  /**
   * Indicates whether the panel is expanded or collapsed.
   */
  readonly isExpanded = model.required<boolean>({ alias: 'expanded' });

  /**
   * Indicates whether the panel content is currently loading.
   */
  readonly isLoading = input.required<boolean>({ alias: 'loading' });

  /**
   * Handles expansion state change when panel opens.
   */
  protected onOpened(): void {
    this.isExpanded.set(true);
  }

  /**
   * Handles expansion state change when panel closes.
   */
  protected onClosed(): void {
    this.isExpanded.set(false);
  }
}
