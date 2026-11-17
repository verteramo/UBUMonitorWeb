/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { MatCheckboxModule } from '@angular/material/checkbox';

/**
 * Compact selectable string row item for virtualized collection lists.
 */
@Component({
  selector: 'app-string-item',
  standalone: true,
  imports: [MatCheckboxModule],
  styles: `
    :host {
      display: block;
      width: 100%;
    }

    .item-row {
      box-sizing: border-box;
      display: flex;
      align-items: center;
      gap: 12px;
      width: 100%;
      height: 36px;
      padding: 0 12px;
      background-color: var(--mat-sys-surface);
      color: var(--mat-sys-on-surface);
      border-bottom: 1px solid var(--mat-sys-outline-variant);
      cursor: pointer;
      user-select: none;
      transition: background-color 120ms ease;

      &:hover {
        background-color: var(--mat-sys-surface-container-low);
      }

      &.selected {
        background-color: color-mix(in srgb, var(--mat-sys-primary) 12%, var(--mat-sys-surface));
        color: var(--mat-sys-on-surface);

        .item-label {
          font-weight: 500;
        }

        &:hover {
          background-color: color-mix(in srgb, var(--mat-sys-primary) 17%, var(--mat-sys-surface));
        }
      }
    }

    mat-checkbox {
      flex-shrink: 0;
    }

    .item-label {
      flex: 1;
      min-width: 0;
      font-size: 13px;
      line-height: 1.3;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
  `,
  template: `
    <div class="item-row" [class.selected]="selected()" (click)="toggle.emit(item())">
      <mat-checkbox
        [checked]="selected()"
        (click)="$event.stopPropagation()"
        (change)="toggle.emit(item())"
      />
      <span class="item-label" [title]="item()">{{ item() }}</span>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StringItemComponent {
  readonly item = input.required<string>();
  readonly selected = input(false);
  readonly toggle = output<string>();
}

export default StringItemComponent;
