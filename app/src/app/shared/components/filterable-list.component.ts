/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import {
  CdkFixedSizeVirtualScroll,
  CdkVirtualForOf,
  CdkVirtualScrollViewport,
} from '@angular/cdk/scrolling';
import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  contentChild,
  input,
  Signal,
  TemplateRef,
} from '@angular/core';
import { FilterControlComponent } from '@shared/components/filter-control.component';

export interface CollectionStoreContract<Item> {
  term: Signal<string>;
  filteredItems: Signal<Item[]>;
  activeFiltersCount: Signal<number>;
  isCompleteSelection: Signal<boolean>;
  isPartialSelection: Signal<boolean>;
  setTerm: (value: string) => void;
  toggleItems: () => void;
  isSelected: (item: Item) => boolean;
  toggleItem: (item: Item) => void;
}

export interface FilterableListItemContext<T> {
  $implicit: T;
  selected: boolean;
  toggle: () => void;
}

/**
 * Generic virtualized filterable list component requiring an explicit item template.
 */
@Component({
  selector: 'app-filterable-list',
  standalone: true,
  imports: [
    NgTemplateOutlet,
    FilterControlComponent,
    CdkVirtualScrollViewport,
    CdkFixedSizeVirtualScroll,
    CdkVirtualForOf,
  ],
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      flex: 1;
      height: 100%;
      min-width: 0;
      min-height: 0;
      overflow: hidden;
      background-color: var(--mat-sys-surface);
    }

    app-filter-control {
      display: block;
      flex-shrink: 0;
      border-bottom: 1px solid var(--mat-sys-outline-variant);
    }

    .virtual-viewport {
      flex: 1;
      width: 100%;
      min-width: 0;
      min-height: 0;
      overflow-x: hidden;

      ::ng-deep .cdk-virtual-scroll-content-wrapper {
        width: 100%;
        max-width: 100%;
      }
    }
  `,
  template: `
    <app-filter-control
      [placeholder]="placeholder()"
      [checked]="store().isCompleteSelection()"
      [indeterminate]="store().isPartialSelection()"
      [badge]="store().activeFiltersCount()"
      [term]="store().term()"
      (termChange)="store().setTerm($event)"
      (toggleAll)="store().toggleItems()"
    >
      <ng-content select="[filterExtra]" />
    </app-filter-control>

    <cdk-virtual-scroll-viewport
      [itemSize]="itemSize()"
      [minBufferPx]="itemSize() * 5"
      [maxBufferPx]="itemSize() * 10"
      class="virtual-viewport"
    >
      <ng-container *cdkVirtualFor="let item of store().filteredItems(); trackBy: trackBy()">
        <ng-container *ngTemplateOutlet="itemTemplate(); context: createItemContext(item)" />
      </ng-container>
    </cdk-virtual-scroll-viewport>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FilterableListComponent<T> {
  readonly store = input.required<CollectionStoreContract<T>>();
  readonly placeholder = input($localize`Filter...`);
  readonly itemSize = input(36);
  readonly trackBy = input<(index: number, item: T) => unknown>((_index: number, item: T) => item);

  protected readonly itemTemplate =
    contentChild.required<TemplateRef<FilterableListItemContext<T>>>(TemplateRef);

  protected createItemContext(item: T): FilterableListItemContext<T> {
    return {
      $implicit: item,
      selected: this.store().isSelected(item),
      toggle: () => this.store().toggleItem(item),
    };
  }
}
