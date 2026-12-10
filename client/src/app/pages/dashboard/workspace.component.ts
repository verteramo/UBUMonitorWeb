/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-workspace',
  standalone: true,
  styles: `
    :host {
      display: flex;
      flex: 1;
      min-width: 0;
      min-height: 0;
      padding: 8px;
      box-sizing: border-box;
    }

    .workspace-frame {
      position: relative;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      flex: 1;
      min-width: 0;
      min-height: 0;
      border: 4px dashed color-mix(in srgb, var(--mat-sys-outline-variant) 75%, transparent);
      border-radius: 6px;
      background-color: color-mix(
        in srgb,
        var(--mat-sys-surface-container-lowest) 65%,
        transparent
      );
      user-select: none;
      overflow: hidden;
    }

    .watermark-content {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 14px;
      filter: grayscale(100%);
      opacity: 0.11;
      pointer-events: none;
    }

    .watermark-logo {
      max-width: 260px;
      max-height: 160px;
      width: auto;
      height: auto;
      object-fit: contain;
    }

    .workspace-label {
      font-size: 1.5rem;
      font-weight: 600;
      letter-spacing: 0.02em;
      text-transform: none;
      color: var(--mat-sys-on-surface-variant);
      line-height: 1.1;
    }
  `,
  template: `
    <div class="workspace-frame" role="region" i18n-aria-label aria-label="Workspace">
      <div class="watermark-content">
        <img class="watermark-logo" src="logo-alt.png" alt="UBUMonitor" i18n-alt />
        <span class="workspace-label" i18n>Workspace</span>
      </div>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WorkspaceComponent {}
