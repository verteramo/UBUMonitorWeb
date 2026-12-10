/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ViewEncapsulation,
  computed,
  inject,
  input,
  viewChild,
} from '@angular/core';
import { MatDividerModule } from '@angular/material/divider';
import {
  MAT_MENU_PANEL,
  MatMenu,
  MatMenuModule,
  MatMenuPanel,
  MenuPositionX,
  MenuPositionY,
} from '@angular/material/menu';
import { EMPTY, Observable, ReplaySubject, switchMap } from 'rxjs';

/**
 * Creates a lazy {@link MatMenuPanel} proxy bound to {@link MenuComponent} so projected
 * triggers can inject `MAT_MENU_PANEL` and subscribe to hover streams during content init
 * before the host view's `<mat-menu>` has been instantiated.
 */
function createLazyMenuPanel(host: MenuComponent): MatMenuPanel {
  return new Proxy({} as MatMenuPanel, {
    get(_target, prop) {
      const panel = host.resolvedPanel;
      if (!panel) {
        if (prop === 'hover' || prop === '_hovered') {
          return () =>
            host.panelReady$.pipe(
              switchMap((readyPanel) => {
                const fn = Reflect.get(readyPanel, prop, readyPanel) as
                  (() => Observable<unknown>) | undefined;
                return fn ? fn.call(readyPanel) : EMPTY;
              }),
            );
        }
        if (prop === 'closed' || prop === 'close') {
          return host.panelReady$.pipe(
            switchMap(
              (readyPanel) => Reflect.get(readyPanel, prop, readyPanel) as Observable<unknown>,
            ),
          );
        }
        if (prop === 'addItem') {
          return () => undefined;
        }
        return undefined;
      }

      const value = Reflect.get(panel, prop, panel);
      return typeof value === 'function' ? value.bind(panel) : value;
    },
    set(_target, prop, value) {
      const panel = host.resolvedPanel;
      return panel ? Reflect.set(panel, prop, value) : true;
    },
  });
}

/**
 * Reusable styled wrapper around Angular Material's {@link MatMenu}.
 *
 * Provides a deferred `MAT_MENU_PANEL` to projected content so nested `[matMenuTriggerFor]`
 * items natively render submenu arrows, open on pointer hover, and keep parent menus open.
 *
 * Exposes the underlying {@link menu} instance so it can be bound natively to:
 * - Standard triggers: `[matMenuTriggerFor]="myMenu.menu()"`
 * - Context menu triggers: `[matContextMenuTriggerFor]="myMenu.menu()"`
 * - Nested submenus: `<button mat-menu-item [matMenuTriggerFor]="subMenu.menu()">`
 */
@Component({
  selector: 'app-menu',
  standalone: true,
  imports: [MatMenuModule, MatDividerModule],
  providers: [
    {
      provide: MAT_MENU_PANEL,
      useFactory: () => createLazyMenuPanel(inject(MenuComponent)),
    },
  ],
  encapsulation: ViewEncapsulation.None,
  styles: `
    app-menu {
      display: contents;
    }

    .mat-mdc-menu-panel.app-window-menu {
      min-width: 180px;
      border-radius: var(--app-radius, 8px);
      border: 1px solid var(--app-card-border, var(--mat-sys-outline-variant));
      background-color: var(--mat-sys-surface-container-lowest, var(--mat-sys-surface));

      .mat-mdc-menu-content {
        padding: 4px 0;
      }

      .menu-header {
        padding: 6px 14px;
        font-size: 11px;
        font-weight: 600;
        letter-spacing: 0.04em;
        text-transform: uppercase;
        color: var(--mat-sys-on-surface-variant);
        user-select: none;
      }

      mat-divider {
        margin: 4px 0;
      }

      .mat-mdc-menu-item {
        min-height: 34px;
        padding-inline: 14px;
        font-size: 13px;
      }

      .menu-item-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        width: 100%;
      }

      .menu-item-check {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 16px;
        font-weight: 600;
        color: var(--app-selection-accent, var(--mat-sys-primary));
      }
    }
  `,
  template: `
    <mat-menu
      #matMenu="matMenu"
      [class]="computedPanelClass()"
      [hasBackdrop]="hasBackdrop()"
      [xPosition]="xPosition()"
      [yPosition]="yPosition()"
      [overlapTrigger]="overlapTrigger()"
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
export class MenuComponent implements AfterViewInit {
  private readonly destroyRef = inject(DestroyRef);

  /** Underlying Angular Material {@link MatMenu} instance for menu triggers. */
  readonly menu = viewChild.required<MatMenu>('matMenu');

  /** Optional compact header title displayed above a divider at the top of the menu. */
  readonly title = input<string>();

  /** Optional additional CSS class(es) appended to `.app-window-menu`. */
  readonly panelClass = input<string>('');

  /**
   * Optional backdrop override. When omitted (`undefined`), Angular Material automatically
   * enables the backdrop for standard dropdowns and disables it for context menus and submenus.
   */
  readonly hasBackdrop = input<boolean | undefined>(undefined);

  /** Horizontal alignment relative to the trigger (`'before' | 'after'`). */
  readonly xPosition = input<MenuPositionX>('after');

  /** Vertical alignment relative to the trigger (`'above' | 'below'`). */
  readonly yPosition = input<MenuPositionY>('below');

  /** Whether the menu panel should overlap its trigger element. */
  readonly overlapTrigger = input<boolean>(false);

  /** @internal Populated once the component view initializes so pre-view queries never throw. */
  resolvedPanel?: MatMenu;

  /** @internal Emits the resolved {@link MatMenu} instance once its view has initialized. */
  readonly panelReady$ = new ReplaySubject<MatMenu>(1);

  /** Combined CSS classes applied to the `mat-menu` overlay panel. */
  protected readonly computedPanelClass = computed(() =>
    ['app-window-menu', this.panelClass()].filter(Boolean).join(' '),
  );

  constructor() {
    this.destroyRef.onDestroy(() => this.panelReady$.complete());
  }

  ngAfterViewInit(): void {
    this.resolvedPanel = this.menu();
    this.panelReady$.next(this.resolvedPanel);
  }
}
