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

/**
 * Fallback image asset displayed when no profile picture is provided or the image fails to load.
 */
const DEFAULT_USER_AVATAR = 'user_blank.png';

/**
 * Contract accepted by {@link AvatarComponent}.
 */
export type AvatarData = {
  picture?: string | null;
  fullName: string;
};

/**
 * Reusable avatar component displaying a user or participant profile picture with
 * configurable size, circular or square framing, shimmer loading state, and fallback image.
 */
@Component({
  selector: 'app-avatar',
  host: {
    class: 'app-image-frame',
    '[class.square]': 'isSquare()',
    '[style.width.px]': 'size()',
    '[style.height.px]': 'size()',
  },
  styles: `
    :host {
      border-radius: 50%;
      background-color: var(--mat-sys-surface-container-high);
      border: 1px solid color-mix(in srgb, var(--mat-sys-outline) 45%, transparent);
      box-sizing: border-box;

      &.square {
        border-radius: var(--app-radius-sm);
        box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
      }
    }

    .frame-img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      border-radius: inherit;
    }
  `,
  template: `
    <img
      class="frame-img"
      [class.loaded]="isLoaded()"
      [src]="resolvedSrc()"
      [alt]="data().fullName"
      (load)="onLoad()"
      (error)="onError()"
    />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AvatarComponent {
  /**
   * User or participant entity providing `fullName` and optional `picture` URL.
   */
  readonly data = input.required<AvatarData>();

  /**
   * Width and height of the avatar frame in pixels.
   */
  readonly size = input(32, { transform: numberAttribute });

  /**
   * Renders the avatar with a rounded-square frame instead of a circle when `true`.
   */
  readonly isSquare = input(false, { alias: 'square', transform: booleanAttribute });

  /**
   * Resolved initial image URL from {@link data}, defaulting to {@link DEFAULT_USER_AVATAR}.
   */
  protected readonly initialSrc = computed(
    () => this.data().picture?.trim() || DEFAULT_USER_AVATAR,
  );

  /**
   * Active image source URL, automatically reset when {@link initialSrc} changes and
   * falling back to {@link DEFAULT_USER_AVATAR} on load error.
   */
  protected readonly resolvedSrc = linkedSignal(() => this.initialSrc());

  /**
   * Tracks whether the current {@link resolvedSrc} has finished loading.
   */
  protected readonly isLoaded = linkedSignal({
    source: () => this.resolvedSrc(),
    computation: () => false,
  });

  /**
   * Handles successful image load.
   */
  protected onLoad(): void {
    this.isLoaded.set(true);
  }

  /**
   * Switches to {@link DEFAULT_USER_AVATAR} when the remote profile picture fails to load.
   */
  protected onError(): void {
    if (this.resolvedSrc() !== DEFAULT_USER_AVATAR) {
      this.resolvedSrc.set(DEFAULT_USER_AVATAR);
    } else {
      this.isLoaded.set(true);
    }
  }
}
