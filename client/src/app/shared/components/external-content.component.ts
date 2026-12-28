/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { platform } from '@core/platform';

/**
 * Container for rendering pre-prepared external HTML content inside a panel
 * with straight borders, a subtle surface, a left accent rail housing a warning
 * icon with tooltip, and aligned top/bottom vertical spacing.
 */
@Component({
  selector: 'app-external-content',
  imports: [MatIconModule, MatTooltipModule],
  styles: `
    :host {
      --_content-inset-y: 8px;
      --_content-inset-x: 12px;

      display: flex;
      width: 100%;
      height: 100%;
      min-width: 0;
      min-height: 0;
      overflow: hidden;
      box-sizing: border-box;
      border-radius: 0;
      border: 1px solid color-mix(in srgb, var(--app-card-border) 85%, transparent);
      background-color: var(--app-subbar-surface);
    }

    .accent-rail {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: flex-start;
      flex-shrink: 0;
      width: 24px;
      padding: var(--_content-inset-y) 0;
      box-sizing: border-box;
      background-color: color-mix(in srgb, light-dark(#d97706, #fbbf24) 8%, transparent);
      border-right: 1px solid color-mix(in srgb, light-dark(#d97706, #fbbf24) 22%, transparent);

      .warning-trigger {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 16px;
        height: 16px;
        padding: 0;
        border: 0;
        border-radius: 0;
        background: transparent;
        color: light-dark(#d97706, #fbbf24);
        cursor: help;

        &:focus-visible {
          outline: 2px solid light-dark(#d97706, #fbbf24);
          outline-offset: 1px;
        }

        mat-icon {
          font-size: 14px;
          width: 14px;
          height: 14px;
          line-height: 14px;
        }
      }
    }

    .content-body {
      flex: 1 1 auto;
      min-width: 0;
      min-height: 0;
      overflow-y: auto;
      padding: var(--_content-inset-y) var(--_content-inset-x);
      box-sizing: border-box;
      word-break: break-word;

      ::ng-deep > :first-child {
        margin-top: 0;
      }

      ::ng-deep > :last-child {
        margin-bottom: 0;
      }
    }
  `,
  template: `
    <div class="accent-rail">
      <button
        type="button"
        class="warning-trigger"
        [matTooltip]="label()"
        [attr.aria-label]="label()"
      >
        <mat-icon aria-hidden="true">warning</mat-icon>
      </button>
    </div>

    <div class="content-body" [innerHTML]="content()" (click)="onContentClick($event)"></div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExternalContentComponent {
  /** External HTML content to render (sanitized automatically by Angular's `[innerHTML]`). */
  readonly content = input.required<string>();

  /** Localized warning text shown in the tooltip and accessible label. */
  readonly label = input<string>($localize`:@@shared.externalContent:External content`);

  /**
   * Intercepts clicks on anchor elements so external links open safely via the
   * active platform service instead of navigating the application window.
   */
  protected onContentClick(event: MouseEvent): void {
    const target = event.target;
    if (!(target instanceof Element)) return;

    const anchor = target.closest('a[href]');
    if (!(anchor instanceof HTMLAnchorElement) || !anchor.href) return;

    event.preventDefault();
    void platform.openExternalUrl(anchor.href);
  }
}
