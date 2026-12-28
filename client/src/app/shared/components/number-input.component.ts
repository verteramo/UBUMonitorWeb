/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatTooltipModule } from '@angular/material/tooltip';

/**
 * Compact numeric input control with custom vertical stepper buttons, optional leading icon,
 * nullable ("Auto") mode, and CSS custom property hooks for external styling.
 */
@Component({
  selector: 'app-number-input',
  standalone: true,
  imports: [MatFormFieldModule, MatIconModule, MatInputModule, MatTooltipModule],
  host: {
    '[class.is-disabled]': 'disabled()',
  },
  styles: `
    :host {
      --number-input-width: 84px;
      --number-input-height: 28px;
      --number-input-font-size: 11.5px;
      --number-input-icon-size: 14.5px;
      --number-input-bg: var(--app-workspace-surface);
      --number-input-outline: var(--mat-sys-outline);
      --number-input-outline-hover: var(--mat-sys-outline);
      --number-input-icon-color: var(--mat-sys-on-surface-variant);

      display: inline-flex;
      align-items: center;
      transition: opacity 130ms ease;
    }

    :host(.is-disabled) {
      opacity: 0.48;
      pointer-events: none;
    }

    :host ::ng-deep .mat-mdc-form-field.number-input-field {
      width: var(--number-input-width);
      flex-shrink: 0;
      --mat-form-field-container-height: var(--number-input-height);
      --mat-form-field-container-vertical-padding: 3px;
      --mdc-outlined-text-field-outline-color: var(--number-input-outline);
      --mdc-outlined-text-field-hover-outline-color: var(--number-input-outline-hover);
      font-size: var(--number-input-font-size);

      .mat-mdc-text-field-wrapper {
        height: var(--number-input-height) !important;
        min-height: var(--number-input-height) !important;
        padding: 0 3px 0 6px !important;
        background-color: var(--number-input-bg);
      }

      .mat-mdc-form-field-flex,
      .mat-mdc-form-field-infix {
        display: flex !important;
        align-items: center !important;
        gap: 3px;
        height: var(--number-input-height) !important;
        min-height: var(--number-input-height) !important;
        min-width: 0;
        width: 100%;
        padding-top: 0 !important;
        padding-bottom: 0 !important;
      }

      .number-input-leading-icon {
        flex-shrink: 0;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: var(--number-input-icon-size);
        height: var(--number-input-icon-size);
        font-size: var(--number-input-icon-size);
        line-height: var(--number-input-icon-size);
        color: var(--number-input-icon-color);
      }

      input.mat-mdc-input-element[type='number'] {
        flex: 1;
        min-width: 0;
        width: auto;
        font-size: var(--number-input-font-size);
        line-height: 1.2;
        appearance: textfield;
        -moz-appearance: textfield;

        &::-webkit-inner-spin-button,
        &::-webkit-outer-spin-button {
          -webkit-appearance: none;
          margin: 0;
        }
      }

      .number-input-steppers {
        flex-shrink: 0;
        display: flex;
        flex-direction: column;
        justify-content: center;
        height: calc(var(--number-input-height) - 6px);
        border-inline-start: 1px solid
          color-mix(in srgb, var(--mat-sys-outline-variant) 75%, transparent);
        padding-inline-start: 2px;
      }

      .stepper-btn {
        box-sizing: border-box;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 15px;
        height: 50%;
        padding: 0;
        border: none;
        border-radius: 2px;
        background: transparent;
        color: var(--number-input-icon-color);
        cursor: pointer;
        transition:
          background-color 120ms ease,
          color 120ms ease;

        mat-icon {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 13px;
          height: 13px;
          font-size: 13px;
          line-height: 13px;
        }

        &:hover:not(:disabled) {
          background-color: var(--mat-sys-surface-container-low);
          color: var(--mat-sys-on-surface);
        }

        &:active:not(:disabled) {
          background-color: var(--app-selection-bg);
          color: var(--app-selection-accent);
        }

        &:focus-visible {
          outline: 1.5px solid var(--app-selection-accent);
          outline-offset: 0;
        }
      }
    }
  `,
  template: `
    <mat-form-field
      appearance="outline"
      subscriptSizing="dynamic"
      class="number-input-field"
      [matTooltip]="tooltip()"
      [matTooltipDisabled]="disabled() || !tooltip()"
    >
      @if (icon(); as leadingIcon) {
        <mat-icon class="number-input-leading-icon" aria-hidden="true">{{ leadingIcon }}</mat-icon>
      }
      <input
        matInput
        type="number"
        [min]="min()"
        [max]="max()"
        [step]="step()"
        [placeholder]="placeholder()"
        [attr.aria-label]="ariaLabel() || tooltip() || null"
        [disabled]="disabled()"
        [value]="value() ?? ''"
        (input)="onInputChange($event)"
        (change)="onInputChange($event)"
      />
      <div class="number-input-steppers">
        <button
          type="button"
          class="stepper-btn"
          tabindex="-1"
          i18n-aria-label="@@shared.increaseValue"
          aria-label="Increase value"
          [disabled]="disabled() || isAtMax()"
          (click)="increment()"
        >
          <mat-icon aria-hidden="true">keyboard_arrow_up</mat-icon>
        </button>
        <button
          type="button"
          class="stepper-btn"
          tabindex="-1"
          i18n-aria-label="@@shared.decreaseValue"
          aria-label="Decrease value"
          [disabled]="disabled() || isAtMin()"
          (click)="decrement()"
        >
          <mat-icon aria-hidden="true">keyboard_arrow_down</mat-icon>
        </button>
      </div>
    </mat-form-field>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NumberInputComponent {
  readonly value = model<number | null>(null);
  readonly icon = input<string | null>(null);
  readonly min = input<number | null>(1);
  readonly max = input<number | null>(null);
  readonly step = input<number>(1);
  readonly nullable = input<boolean>(true);
  readonly placeholder = input<string>('');
  readonly tooltip = input<string>('');
  readonly ariaLabel = input<string>('');
  readonly disabled = input<boolean>(false);

  protected readonly isAtMin = computed(() => {
    const current = this.value();
    const minVal = this.min();
    if (current === null) return this.nullable();
    return !this.nullable() && minVal !== null && current <= minVal;
  });

  protected readonly isAtMax = computed(() => {
    const current = this.value();
    const maxVal = this.max();
    return current !== null && maxVal !== null && current >= maxVal;
  });

  protected increment(): void {
    if (this.disabled() || this.isAtMax()) return;

    const stepSize = this.step();
    const minVal = this.min();
    const maxVal = this.max();
    const current = this.value();

    const base = current === null ? (minVal ?? 0) : this.roundStep(current + stepSize, stepSize);
    this.value.set(maxVal !== null ? Math.min(base, maxVal) : base);
  }

  protected decrement(): void {
    if (this.disabled() || this.isAtMin()) return;

    const stepSize = this.step();
    const minVal = this.min();
    const current = this.value();

    if (current === null) return;

    const next = this.roundStep(current - stepSize, stepSize);
    if (minVal !== null && next < minVal) {
      this.value.set(this.nullable() ? null : minVal);
      return;
    }

    this.value.set(next);
  }

  protected onInputChange(event: Event): void {
    if (this.disabled()) return;

    const raw = (event.target as HTMLInputElement).value.trim();
    const minVal = this.min();
    const maxVal = this.max();

    if (raw === '') {
      this.value.set(this.nullable() ? null : (minVal ?? 0));
      return;
    }

    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) {
      this.value.set(this.nullable() ? null : (minVal ?? 0));
      return;
    }

    if (minVal !== null && parsed < minVal) {
      this.value.set(this.nullable() ? null : minVal);
      return;
    }

    this.value.set(maxVal !== null ? Math.min(parsed, maxVal) : parsed);
  }

  private roundStep(val: number, stepSize: number): number {
    const decimals = String(stepSize).split('.')[1]?.length ?? 0;
    const factor = 10 ** decimals;
    return Math.round(val * factor) / factor;
  }
}
