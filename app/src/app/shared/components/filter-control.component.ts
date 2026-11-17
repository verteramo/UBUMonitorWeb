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
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatDividerModule } from '@angular/material/divider';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatMenuModule } from '@angular/material/menu';

/**
 * Filter control component with search input, global selection checkbox, and advanced filter menu.
 */
@Component({
  selector: 'app-filter-control',
  standalone: true,
  imports: [
    MatFormFieldModule,
    MatCheckboxModule,
    MatInputModule,
    MatIconModule,
    MatButtonModule,
    MatBadgeModule,
    MatMenuModule,
    MatDividerModule,
  ],
  styles: `
    .filter-row {
      display: flex;
      flex-direction: row;
      align-items: center;
      gap: 12px;
      padding: 8px 12px;
      background-color: var(--app-subbar-surface);
      color: var(--mat-sys-on-surface);
      border-bottom: 1px solid var(--mat-sys-outline-variant);

      mat-checkbox {
        width: 36px;
        height: 30px;
        flex-shrink: 0;
        display: flex;
        align-items: center;
        justify-content: center;
      }

      mat-form-field {
        flex: 1;
        min-width: 0;
        background-color: var(--mat-sys-surface);
        border-radius: var(--app-radius-sm, 4px);

        ::ng-deep {
          .mat-mdc-text-field-wrapper {
            padding-top: 0 !important;
            padding-bottom: 0 !important;
          }
          .mat-mdc-form-field-flex {
            height: 30px !important;
            align-items: center !important;
          }
          .mat-mdc-form-field-infix {
            padding: 0 !important;
            min-height: auto !important;
            display: flex;
            align-items: center;
          }
        }
      }

      button {
        width: 30px;
        height: 30px;
        padding: 0;
        display: flex;
        align-items: center;
        justify-content: center;
      }
    }

    ::ng-deep .filters-menu {
      padding: 8px;
      display: flex;
      flex-direction: column;
      gap: 8px;
      min-width: 200px;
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

      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <input
          #searchInput
          matInput
          [placeholder]="placeholder()"
          [value]="term()"
          (input)="term.set(searchInput.value)"
        />
        @if (term()) {
          <button matSuffix matIconButton aria-label="Clear" (click)="term.set('')">
            <mat-icon>close</mat-icon>
          </button>
        } @else {
          <mat-icon matSuffix>search</mat-icon>
        }
      </mat-form-field>

      @if (hasContent()) {
        <button matIconButton [matMenuTriggerFor]="filters">
          <mat-icon
            aria-hidden="false"
            [matBadge]="badge()"
            [matBadgeHidden]="badge() === 0"
            matBadgeSize="medium"
            matBadgeColor="accent"
          >
            filter_list
          </mat-icon>
        </button>
      }
    </div>

    <mat-menu #filters="matMenu" xPosition="before">
      <div class="filters-menu" (click)="$event.stopPropagation()">
        <h3 i18n>Filters</h3>
        <mat-divider />
        <div #content>
          <ng-content />
        </div>
      </div>
    </mat-menu>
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
