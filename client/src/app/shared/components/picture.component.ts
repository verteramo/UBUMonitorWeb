/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { HttpClient } from '@angular/common/http';
import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  numberAttribute,
  signal,
} from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { environment as env } from '@env/environment';
import { Subscription } from 'rxjs';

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
    @if (!hasError() && resolvedSrc(); as imgSrc) {
      <img
        class="frame-img"
        [class.loaded]="!isLoading()"
        [style.object-fit]="fit()"
        [src]="imgSrc"
        [matTooltip]="tooltip()"
        alt=""
        loading="lazy"
        (load)="isLoading.set(false)"
        (error)="onError()"
      />
    } @else if (hasError()) {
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
  private readonly http = inject(HttpClient);
  private readonly destroyRef = inject(DestroyRef);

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

  protected readonly resolvedSrc = signal<string | null>(null);
  protected readonly hasError = signal(false);
  protected readonly isLoading = signal(false);

  protected readonly iconSize = computed(() =>
    Math.max(12, Math.min(this.width(), this.height()) - this.padding() * 2),
  );

  private objectUrl: string | null = null;
  private activeSub: Subscription | null = null;

  constructor() {
    this.destroyRef.onDestroy(() => this.cleanup());

    effect(() => {
      const rawUrl = this.src()?.trim() ?? '';
      this.cleanup();

      if (!rawUrl) {
        this.resolvedSrc.set(null);
        this.hasError.set(true);
        this.isLoading.set(false);
        return;
      }

      this.hasError.set(false);
      this.isLoading.set(true);

      if (!rawUrl.startsWith(env.project.serviceBaseUrl)) {
        this.resolvedSrc.set(rawUrl);
        return;
      }

      this.resolvedSrc.set(null);
      this.activeSub = this.http.get(rawUrl, { responseType: 'blob' }).subscribe({
        next: (blob) => {
          this.objectUrl = URL.createObjectURL(blob);
          this.resolvedSrc.set(this.objectUrl);
        },
        error: () => this.onError(),
      });
    });
  }

  protected onError(): void {
    this.hasError.set(true);
    this.isLoading.set(false);
  }

  private cleanup(): void {
    this.activeSub?.unsubscribe();
    this.activeSub = null;

    if (this.objectUrl) {
      URL.revokeObjectURL(this.objectUrl);
      this.objectUrl = null;
    }
  }
}
