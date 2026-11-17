/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  input,
  model,
  output,
  viewChild,
} from '@angular/core';
import { MatBadgeModule } from '@angular/material/badge';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MenuComponent } from '@shared/components/menu.component';

/**
 * Compact filter control component with bulk selection checkbox, search input, and optional filter menu.
 */
@Component({
  selector: 'app-filter-control',
  standalone: true,
  imports: [MatCheckboxModule, MatIconModule, MatBadgeModule, MenuComponent, MatMenuModule],
  styles: `
    :host {
      display: block;
      --mat-checkbox-state-layer-size: 32px;
      --mat-badge-background-color: var(--mat-sys-primary);
      --mat-badge-text-color: var(--mat-sys-on-primary);
    }

    .filter-row {
      box-sizing: border-box;
      display: flex;
      align-items: center;
      gap: 8px;
      min-height: 36px;
      padding: 4px 12px 4px 16px;
      background-color: var(--app-subbar-surface);
      color: var(--mat-sys-on-surface);
    }

    mat-checkbox {
      flex-shrink: 0;
      display: inline-flex;
      align-items: center;
    }

    .search-box {
      box-sizing: border-box;
      display: flex;
      align-items: center;
      gap: 4px;
      flex: 1;
      min-width: 0;
      height: 26px;
      padding: 0 6px 0 8px;
      border-radius: var(--app-radius-sm, 4px);
      border: 1px solid var(--mat-sys-outline-variant);
      background-color: var(--mat-sys-surface);
      transition:
        border-color 140ms ease,
        box-shadow 140ms ease;

      &:hover {
        border-color: var(--mat-sys-outline);
      }

      &:focus-within {
        border-color: var(--mat-sys-primary);
        box-shadow: 0 0 0 1px var(--mat-sys-primary);
      }

      input {
        flex: 1;
        min-width: 0;
        width: 100%;
        height: 100%;
        padding: 0;
        border: 0;
        outline: 0;
        background: transparent;
        color: var(--mat-sys-on-surface);
        font-family: inherit;
        font-size: 12px;
        line-height: 1.2;

        &::placeholder {
          color: var(--mat-sys-on-surface-variant);
          opacity: 0.75;
        }
      }

      .search-icon {
        flex-shrink: 0;
        width: 15px;
        height: 15px;
        font-size: 15px;
        line-height: 15px;
        color: var(--mat-sys-on-surface-variant);
        opacity: 0.7;
        pointer-events: none;
      }

      .clear-btn {
        flex-shrink: 0;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 18px;
        height: 18px;
        padding: 0;
        border: 0;
        border-radius: 50%;
        background: transparent;
        color: var(--mat-sys-on-surface-variant);
        cursor: pointer;
        transition:
          background-color 120ms ease,
          color 120ms ease;

        mat-icon {
          width: 13px;
          height: 13px;
          font-size: 13px;
          line-height: 13px;
        }

        &:hover {
          background-color: color-mix(in srgb, var(--mat-sys-on-surface) 8%, transparent);
          color: var(--mat-sys-on-surface);
        }

        &:focus-visible {
          outline: 1.5px solid var(--mat-sys-primary);
        }
      }
    }

    .filter-menu-btn {
      box-sizing: border-box;
      flex-shrink: 0;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 26px;
      height: 26px;
      padding: 0;
      border-radius: var(--app-radius-sm, 4px);
      border: 1px solid transparent;
      background: transparent;
      color: var(--mat-sys-on-surface-variant);
      cursor: pointer;
      transition:
        background-color 140ms ease,
        border-color 140ms ease,
        color 140ms ease;

      mat-icon {
        width: 17px;
        height: 17px;
        font-size: 17px;
        line-height: 17px;
      }

      &:hover {
        background-color: color-mix(in srgb, var(--mat-sys-on-surface) 6%, transparent);
        color: var(--mat-sys-on-surface);
      }

      &.has-filters {
        background-color: color-mix(in srgb, var(--mat-sys-primary) 12%, transparent);
        border-color: color-mix(in srgb, var(--mat-sys-primary) 30%, transparent);
        color: var(--mat-sys-primary);

        &:hover {
          background-color: color-mix(in srgb, var(--mat-sys-primary) 18%, transparent);
        }
      }

      &:focus-visible {
        outline: 2px solid var(--mat-sys-primary);
        outline-offset: 1px;
      }
    }

    .filters-menu-content {
      padding: 6px 8px;
      display: flex;
      flex-direction: column;
      gap: 8px;
      min-width: 185px;
    }

    ::ng-deep .mat-badge-content {
      box-sizing: border-box;
      width: 14px !important;
      height: 14px !important;
      font-size: 9px !important;
      font-weight: 600;
      font-variant-numeric: tabular-nums;
      line-height: 12px !important;
      top: -4px !important;
      right: -4px !important;
      border: 1px solid var(--app-subbar-surface);
    }
  `,
  template: `
    <div class="filter-row">
      <mat-checkbox
        i18n-title
        title="Select all"
        [checked]="checked()"
        [indeterminate]="indeterminate()"
        (change)="toggleAll.emit()"
      />

      <div class="search-box">
        <input
          #searchInput
          type="text"
          [placeholder]="placeholder()"
          [value]="term()"
          (input)="term.set(searchInput.value)"
        />
        @if (term()) {
          <button
            type="button"
            class="clear-btn"
            i18n-aria-label
            aria-label="Clear"
            (click)="term.set('')"
          >
            <mat-icon>close</mat-icon>
          </button>
        } @else {
          <mat-icon class="search-icon" aria-hidden="true">search</mat-icon>
        }
      </div>

      @if (hasContent()) {
        <button
          type="button"
          class="filter-menu-btn"
          [class.has-filters]="badge() > 0"
          [matMenuTriggerFor]="filterMenu.menu()"
          i18n-title
          title="Filters"
        >
          <mat-icon
            aria-hidden="false"
            [matBadge]="badge()"
            [matBadgeHidden]="badge() === 0"
            matBadgeSize="small"
          >
            filter_list
          </mat-icon>
        </button>
      }
    </div>

    <app-menu #filterMenu i18n-title title="Filters" xPosition="before">
      <div class="filters-menu-content" (click)="$event.stopPropagation()">
        <div #content>
          <ng-content />
        </div>
      </div>
    </app-menu>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FilterControlComponent {
  readonly placeholder = input('');
  readonly checked = input(false);
  readonly indeterminate = input(false);
  readonly badge = input(0);
  readonly term = model('');

  readonly toggleAll = output();

  protected readonly content = viewChild<ElementRef<HTMLDivElement>>('content');

  protected readonly hasContent = computed(() => {
    const element = this.content()?.nativeElement;
    return element ? element.children.length > 0 : false;
  });
}
