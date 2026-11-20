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
  standalone: true,
  imports: [MatMenuModule, MatDividerModule],
  styles: `
    :host {
      display: none;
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

    let elementBelow: Element | null = null;
    backdrop.style.pointerEvents = 'none';
    try {
      elementBelow = document.elementFromPoint(event.clientX, event.clientY);
    } finally {
      backdrop.style.pointerEvents = '';
    }

    const otherTrigger = elementBelow?.closest<HTMLElement>('[aria-haspopup="menu"]');
    if (!otherTrigger) return;

    if (otherTrigger.getAttribute('aria-controls') === this.menu().panelId) return;

    if (
      otherTrigger.hasAttribute('disabled') ||
      otherTrigger.getAttribute('aria-disabled') === 'true'
    ) {
      return;
    }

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
