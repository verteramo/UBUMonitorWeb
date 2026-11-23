/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

/**
 * Reusable dashboard tab workspace layout providing a top toolbar slot
 * and a framed inner workspace island with integrated empty-state support.
 */
@Component({
  selector: 'app-workspace-layout',
  standalone: true,
  imports: [MatIconModule],
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      flex: 1;
      width: 100%;
      height: 100%;
      min-width: 0;
      min-height: 0;
      overflow: hidden;
    }

    .workspace-toolbar {
      flex-shrink: 0;
      min-width: 0;

      &:empty {
        display: none;
      }
    }

    .workspace-island {
      position: relative;
      display: flex;
      flex: 1;
      min-width: 0;
      min-height: 0;
      margin: var(--app-panel-gap);
      background-color: var(--app-workspace-surface);
      border: 1px solid var(--app-card-border);
      border-radius: var(--app-radius);
      overflow: hidden;
    }

    .workspace-empty-state {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 10px;
      flex: 1;
      width: 100%;
      height: 100%;
      padding: 24px;
      color: var(--mat-sys-on-surface-variant);
      text-align: center;

      mat-icon {
        font-size: 36px;
        width: 36px;
        height: 36px;
        opacity: 0.65;
      }

      p {
        margin: 0;
        font-size: 13.5px;
      }
    }
  `,
  template: `
    <div class="workspace-toolbar">
      <ng-content select="[workspaceToolbar]" />
    </div>

    <div class="workspace-island">
      @if (empty()) {
        <div class="workspace-empty-state">
          <mat-icon aria-hidden="true">{{ emptyIcon() }}</mat-icon>
          <p>{{ emptyMessage() }}</p>
        </div>
      } @else {
        <ng-content />
      }
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WorkspaceLayoutComponent {
  /** Whether the workspace has no data to display and should render the integrated empty state. */
  readonly empty = input<boolean>(false);

  /** Material icon name shown when `empty` is `true`. */
  readonly emptyIcon = input<string>('bar_chart');

  /** Descriptive message shown when `empty` is `true`. */
  readonly emptyMessage = input<string>('');
}
