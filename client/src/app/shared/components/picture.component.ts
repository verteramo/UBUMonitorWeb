/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  linkedSignal,
  numberAttribute,
} from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';

@Component({
  selector: 'app-picture',
  imports: [MatIconModule, MatTooltipModule],
  host: {
    class: 'app-image-frame',
    '[class.circle]': 'circle()',
    '[class.loaded]': '!isLoading()',
    '[style.width.px]': 'width()',
    '[style.height.px]': 'height()',
    '[style.padding.px]': 'padding()',
  },
  styles: `
    :host {
      --app-skeleton-base: #eef0f3;
      --app-skeleton-highlight: #f8f9fb;
      border-radius: var(--app-radius-sm);
      background-color: #ffffff;
      border: 1px solid color-mix(in srgb, var(--mat-sys-outline) 50%, transparent);

      &.circle {
        border-radius: 50%;
      }
    }

    .frame-img {
      width: 100%;
      height: 100%;
      border-radius: inherit;
    }

    .fallback-icon {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      color: #44474e;
      opacity: 0.72;
    }
  `,
  template: `
    @if (!hasError()) {
      <img
        class="frame-img"
        [class.loaded]="!isLoading()"
        [style.object-fit]="fit()"
        [src]="src()"
        [matTooltip]="tooltip()"
        alt=""
        loading="lazy"
        (load)="isLoading.set(false)"
        (error)="onError()"
      />
    } @else {
      <mat-icon
        class="fallback-icon"
        [matTooltip]="tooltip()"
        [style.font-size.px]="iconSize()"
        [style.width.px]="iconSize()"
        [style.height.px]="iconSize()"
        [style.line-height.px]="iconSize()"
        aria-hidden="true"
      >
        {{ icon() }}
      </mat-icon>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PictureComponent {
  /** URL de la imagen principal. */
  readonly src = input.required<string | null | undefined>();

  /** Ancho del marco en píxeles. */
  readonly width = input.required<number, unknown>({ transform: numberAttribute });

  /** Alto del marco en píxeles. */
  readonly height = input.required<number, unknown>({ transform: numberAttribute });

  /** Texto descriptivo mostrado en un tooltip al pasar el cursor. */
  readonly tooltip = input<string>('');

  /** Icono de Material mostrado si falla la carga de la imagen. */
  readonly icon = input<string>('image');

  /** Padding interno en píxeles. */
  readonly padding = input(0, { transform: numberAttribute });

  /** Ajuste de la imagen dentro del marco. */
  readonly fit = input<'cover' | 'contain'>('cover');

  /** Forma circular si es `true`. */
  readonly circle = input(false, { transform: booleanAttribute });

  protected readonly hasError = linkedSignal(() => !this.src()?.trim());
  protected readonly isLoading = linkedSignal(() => Boolean(this.src()?.trim()));

  protected readonly iconSize = computed(() =>
    Math.max(12, Math.min(this.width(), this.height()) - this.padding() * 2),
  );

  protected onError(): void {
    this.hasError.set(true);
    this.isLoading.set(false);
  }
}
