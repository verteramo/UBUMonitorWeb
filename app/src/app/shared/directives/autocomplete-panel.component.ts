/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

/**
 * Built-in visual density and surface presets for {@link AutocompletePanelComponent}.
 */
export type AutocompletePanelPreset = 'default' | 'mat-field' | 'table-filter';

/**
 * Floating listbox panel rendered inside a CDK Overlay for {@link AutocompleteDirective}.
 */
@Component({
  selector: 'app-autocomplete-panel',
  standalone: true,
  host: {
    '[class.mat-field-autocomplete-panel]': "preset() === 'mat-field'",
    '[class.table-filter-autocomplete-panel]': "preset() === 'table-filter'",
  },
  styles: `
    :host {
      display: block;
      width: 100%;
    }

    :host(.mat-field-autocomplete-panel) {
      --app-autocomplete-panel-bg: var(--mat-sys-surface-container);
      --app-autocomplete-panel-padding: 8px 0;
      --app-autocomplete-panel-radius: 0 0 4px 4px;
      --app-autocomplete-panel-border: none;
      --app-autocomplete-panel-shadow: var(--mat-sys-level2, 0 3px 6px rgba(0, 0, 0, 0.16));
      --app-autocomplete-option-height: 48px;
      --app-autocomplete-option-padding: 0 16px;
      --app-autocomplete-option-radius: 0;
      --app-autocomplete-option-font-size: 16px;
    }

    :host(.table-filter-autocomplete-panel) {
      --app-autocomplete-panel-padding: 3px;
      --app-autocomplete-option-height: 24px;
      --app-autocomplete-option-padding: 2px 7px;
      --app-autocomplete-option-font-size: 11px;
    }

    .autocomplete-panel {
      box-sizing: border-box;
      width: 100%;
      max-height: var(--app-autocomplete-panel-max-height, 240px);
      overflow-y: auto;
      padding: var(--app-autocomplete-panel-padding, 4px);
      border-radius: var(--app-autocomplete-panel-radius, var(--app-radius-sm, 4px));
      border: var(--app-autocomplete-panel-border, 1px solid var(--mat-sys-outline-variant));
      background-color: var(--app-autocomplete-panel-bg, var(--app-workspace-surface));
      box-shadow: var(--app-autocomplete-panel-shadow, var(--app-island-shadow));
    }

    .autocomplete-option {
      box-sizing: border-box;
      display: flex;
      align-items: center;
      width: 100%;
      min-height: var(--app-autocomplete-option-height, 28px);
      padding: var(--app-autocomplete-option-padding, 5px 10px);
      border: none;
      border-radius: var(--app-autocomplete-option-radius, var(--app-radius-sm, 4px));
      background: transparent;
      color: var(--mat-sys-on-surface);
      font-family: inherit;
      font-size: var(--app-autocomplete-option-font-size, 12px);
      line-height: 1.3;
      text-align: left;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      cursor: pointer;
      transition:
        background-color 110ms ease,
        color 110ms ease;

      &:hover,
      &.active {
        background-color: var(--app-selection-bg);
        color: var(--mat-sys-primary);
      }
    }
  `,
  template: `
    @if (options().length > 0) {
      <div class="autocomplete-panel" role="listbox" (mousedown)="$event.preventDefault()">
        @for (option of options(); track option; let idx = $index) {
          <button
            type="button"
            role="option"
            class="autocomplete-option"
            [class.active]="highlightedIndex() === idx"
            [attr.aria-selected]="highlightedIndex() === idx"
            (click)="onSelectOption(option)"
          >
            {{ option }}
          </button>
        }
      </div>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AutocompletePanelComponent {
  /** Filtered suggestion items to display. */
  readonly options = input.required<readonly string[]>();

  /** Currently keyboard-highlighted option index. */
  readonly highlightedIndex = input<number>(-1);

  /** Visual density and surface preset applied to the panel host. */
  readonly preset = input<AutocompletePanelPreset>('default');

  /** Emitted when the user clicks an option. */
  readonly optionSelected = output<string>();

  /**
   * Emits the selected option string when clicked.
   *
   * @param option Selected suggestion text.
   */
  protected onSelectOption(option: string): void {
    this.optionSelected.emit(option);
  }
}
