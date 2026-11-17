/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  input,
  viewChild,
} from '@angular/core';
import { MatDividerModule } from '@angular/material/divider';
import { MatMenu, MatMenuModule, MenuPositionX, MenuPositionY } from '@angular/material/menu';

/**
 * Shared compact window-style dropdown menu wrapping Angular Material's [MatMenu].
 *
 * Preserves native outside-click and Escape dismissal while forwarding clicks made on
 * other menu triggers so switching between menus happens in a single click.
 */
@Component({
  selector: 'app-menu',
  imports: [MatMenuModule, MatDividerModule],
  styles: `
    :host {
      display: none;
    }

    ::ng-deep .mat-mdc-menu-panel.app-window-menu {
      min-width: 156px !important;
      max-width: 260px !important;
      background-color: var(--mat-sys-surface-container-high) !important;
      color: var(--mat-sys-on-surface) !important;
      border: 1px solid
        color-mix(in srgb, var(--mat-sys-outline) 45%, var(--mat-sys-outline-variant)) !important;
      border-radius: var(--app-radius, 6px) !important;
      box-shadow:
        0 6px 18px rgba(0, 0, 0, 0.18),
        0 1px 4px rgba(0, 0, 0, 0.1) !important;

      .mat-mdc-menu-content {
        padding: 4px !important;
      }

      .menu-header {
        padding: 5px 8px 6px;
        font-size: 11px;
        font-weight: 600;
        letter-spacing: 0.4px;
        line-height: 1.2;
        text-transform: uppercase;
        color: var(--mat-sys-on-surface-variant);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        user-select: none;
      }

      mat-divider {
        margin: 2px 4px 4px !important;
        border-top-color: var(--mat-sys-outline-variant) !important;
      }

      .mat-mdc-menu-item {
        min-height: 30px !important;
        height: 30px !important;
        padding: 0 8px !important;
        margin: 1px 0 !important;
        border-radius: var(--app-radius-sm, 4px) !important;
        font-size: 13px !important;
        line-height: 1.2 !important;

        .mat-mdc-menu-item-text {
          display: flex;
          align-items: center;
          width: 100%;
          font-size: 13px;
          line-height: 1.2;
        }

        .mat-icon {
          font-size: 17px !important;
          width: 17px !important;
          height: 17px !important;
          margin-right: 8px !important;
          color: var(--mat-sys-on-surface-variant);
        }
      }
    }
  `,
  template: `
    <mat-menu
      [class]="computedPanelClass()"
      [hasBackdrop]="hasBackdrop()"
      [xPosition]="xPosition()"
      [yPosition]="yPosition()"
      [overlapTrigger]="overlapTrigger()"
      (opened)="onOpened()"
      (closed)="onClosed()"
    >
      @if (title()) {
        <div class="menu-header">{{ title() }}</div>
        <mat-divider />
      }
      <ng-content />
    </mat-menu>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MenuComponent {
  private readonly destroyRef = inject(DestroyRef);

  /** Underlying Angular Material menu instance for `[matMenuTriggerFor]`. */
  readonly menu = viewChild.required(MatMenu);

  /** Optional compact header title displayed above a divider. */
  readonly title = input<string>();

  /** Optional extra CSS class(es) appended to the overlay panel. */
  readonly panelClass = input<string>('');

  /** Whether to render an overlay backdrop behind the menu. */
  readonly hasBackdrop = input<boolean>(true);

  /** Horizontal alignment relative to the trigger. */
  readonly xPosition = input<MenuPositionX>('after');

  /** Vertical alignment relative to the trigger. */
  readonly yPosition = input<MenuPositionY>('below');

  /** Whether the menu should overlap its trigger element. */
  readonly overlapTrigger = input<boolean>(false);

  protected readonly computedPanelClass = computed(() =>
    ['app-window-menu', this.panelClass()].filter(Boolean).join(' '),
  );

  private activeBackdrop: HTMLElement | null = null;

  private readonly onBackdropClick = (event: MouseEvent): void => {
    const backdrop = this.activeBackdrop;
    if (!backdrop) return;

    // Detectar qué elemento hay debajo del backdrop en el punto del clic
    backdrop.style.pointerEvents = 'none';
    const elementBelow = document.elementFromPoint(event.clientX, event.clientY);
    backdrop.style.pointerEvents = '';

    const otherTrigger = elementBelow?.closest<HTMLElement>('[aria-haspopup="menu"]');
    if (!otherTrigger) return;

    // Si es el mismo disparador que abrió este menú, dejar que el backdrop lo cierre sin reabrir
    if (otherTrigger.getAttribute('aria-controls') === this.menu().panelId) return;

    if (
      otherTrigger.hasAttribute('disabled') ||
      otherTrigger.getAttribute('aria-disabled') === 'true'
    ) {
      return;
    }

    // Tras cerrarse el menú actual por el clic en el backdrop, abrir el nuevo en el mismo ciclo
    setTimeout(() => otherTrigger.click(), 0);
  };

  constructor() {
    this.destroyRef.onDestroy(() => this.detachBackdropListener());
  }

  protected onOpened(): void {
    this.detachBackdropListener();

    const panelEl = document.getElementById(this.menu().panelId);
    const boundingBox = panelEl?.closest('.cdk-overlay-connected-position-bounding-box');
    const prevSibling = boundingBox?.previousElementSibling;

    if (
      prevSibling instanceof HTMLElement &&
      prevSibling.classList.contains('cdk-overlay-backdrop')
    ) {
      this.activeBackdrop = prevSibling;
      this.activeBackdrop.addEventListener('click', this.onBackdropClick);
    }
  }

  protected onClosed(): void {
    this.detachBackdropListener();
  }

  private detachBackdropListener(): void {
    if (!this.activeBackdrop) return;
    this.activeBackdrop.removeEventListener('click', this.onBackdropClick);
    this.activeBackdrop = null;
  }
}
