/*
 * Este fichero forma parte de UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Reusable three-section layout component (`header`, `main`, `footer`) with padded main content area.
 */
@Component({
  selector: 'app-section-layout',
  standalone: true,
  styles: `
    :host {
      box-sizing: border-box;
      display: flex;
      flex-direction: column;
      flex: 1;
      width: 100%;
      height: 100%;
      min-width: 0;
      min-height: 0;
      overflow: hidden;
      background-color: var(--mat-sys-surface);
    }

    .section-header {
      flex-shrink: 0;
      min-width: 0;

      &:empty {
        display: none;
      }
    }

    .section-main {
      box-sizing: border-box;
      display: flex;
      flex-direction: column;
      flex: 1;
      width: 100%;
      min-width: 0;
      min-height: 0;
      padding: var(--app-island-padding);
      overflow: hidden;

      &.no-padding {
        padding: 0;
      }
    }

    .section-footer {
      flex-shrink: 0;
      min-width: 0;

      &:empty {
        display: none;
      }
    }
  `,
  template: `
    <header class="section-header"><ng-content select="header, [header]" /></header>
    <main class="section-main" [class.no-padding]="!padded()">
      <ng-content select="main, [main]" />
      <ng-content />
    </main>
    <footer class="section-footer"><ng-content select="footer, [footer]" /></footer>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SectionLayoutComponent {
  /** Whether the main section applies internal island padding. */
  readonly padded = input(true);
}
