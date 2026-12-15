/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  effect,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

/**
 * Single-row horizontal scroll strip tracking overflow and scroll boundaries via
 * {@link ResizeObserver} and {@link MutationObserver}.
 */
@Component({
  selector: 'app-horizontal-carousel',
  styles: `
    :host {
      display: block;
      min-width: 0;
    }

    .carousel-track {
      display: flex;
      align-items: center;
      flex-wrap: nowrap;
      overflow-x: auto;
      overflow-y: hidden;
      scrollbar-width: none;
      -ms-overflow-style: none;

      &::-webkit-scrollbar {
        display: none;
      }

      ::ng-deep > * {
        flex-shrink: 0;
      }
    }
  `,
  template: `
    <div
      #track
      class="carousel-track"
      [style.gap.px]="gap()"
      [style.padding]="padding()"
      [style.min-height]="minHeight()"
      (scroll)="updateState()"
    >
      <ng-content />
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HorizontalCarouselComponent {
  private readonly track = viewChild.required<ElementRef<HTMLElement>>('track');

  /** Gap in pixels between projected horizontal items. */
  readonly gap = input<number>(6);

  /** CSS padding applied to the scrollable track. */
  readonly padding = input<string>('4px 8px');

  /** Optional minimum height (CSS length) for the scrollable track. */
  readonly minHeight = input<string | null>(null);

  /** Whether the horizontal strip content overflows its visible viewport width. */
  readonly hasOverflow = signal(false);

  /** Whether the track can currently scroll backward. */
  readonly canScrollPrev = signal(false);

  /** Whether the track can currently scroll forward. */
  readonly canScrollNext = signal(false);

  constructor() {
    effect((onCleanup) => {
      const el = this.track().nativeElement;
      this.updateState();

      const resizeObserver = new ResizeObserver(() => this.updateState());
      resizeObserver.observe(el);

      const mutationObserver = new MutationObserver(() => this.updateState());
      mutationObserver.observe(el, { childList: true, subtree: true });

      onCleanup(() => {
        resizeObserver.disconnect();
        mutationObserver.disconnect();
      });
    });
  }

  /**
   * Smoothly scrolls the track by approximately three quarters of its visible width.
   *
   * @param direction Scroll direction (`-1` for previous, `1` for next).
   */
  scroll(direction: -1 | 1): void {
    const el = this.track().nativeElement;
    const step = Math.max(el.clientWidth * 0.75, 120);
    el.scrollBy({ left: direction * step, behavior: 'smooth' });
  }

  /**
   * Recalculates overflow and directional navigation button states from current scroll geometry.
   */
  updateState(): void {
    const el = this.track().nativeElement;
    const maxScroll = el.scrollWidth - el.clientWidth;
    const overflows = maxScroll > 1;
    this.hasOverflow.set(overflows);
    this.canScrollPrev.set(overflows && el.scrollLeft > 1);
    this.canScrollNext.set(overflows && el.scrollLeft < maxScroll - 1);
  }
}

/**
 * Previous/next chevron controls bound to a {@link HorizontalCarouselComponent} instance.
 * Renders only when the bound carousel overflows its container.
 */
@Component({
  selector: 'app-carousel-controls',
  imports: [MatButtonModule, MatIconModule],
  template: `
    @if (carousel().hasOverflow()) {
      <div class="app-badge-carousel-controls">
        <button
          mat-icon-button
          type="button"
          class="app-badge-carousel-btn"
          [disabled]="!carousel().canScrollPrev()"
          (click)="carousel().scroll(-1)"
          [attr.aria-label]="prevLabel()"
        >
          <mat-icon aria-hidden="true">chevron_left</mat-icon>
        </button>

        <button
          mat-icon-button
          type="button"
          class="app-badge-carousel-btn"
          [disabled]="!carousel().canScrollNext()"
          (click)="carousel().scroll(1)"
          [attr.aria-label]="nextLabel()"
        >
          <mat-icon aria-hidden="true">chevron_right</mat-icon>
        </button>
      </div>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CarouselControlsComponent {
  /** Target horizontal carousel instance controlled by these buttons. */
  readonly carousel = input.required<HorizontalCarouselComponent>();

  /** Accessible label for the previous scroll button. */
  readonly prevLabel = input<string>('Previous items');

  /** Accessible label for the next scroll button. */
  readonly nextLabel = input<string>('Next items');
}
