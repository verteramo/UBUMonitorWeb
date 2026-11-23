/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { Overlay, OverlayRef } from '@angular/cdk/overlay';
import { ComponentPortal } from '@angular/cdk/portal';
import {
  ComponentRef,
  Directive,
  ElementRef,
  OnDestroy,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import {
  AutocompletePanelComponent,
  AutocompletePanelPreset,
} from './autocomplete-panel.component';

/**
 * Matching strategy used to filter candidate options against the normalized query.
 */
export type AutocompleteMatchMode = 'prefix' | 'contains';

/**
 * Attaches predictive autocomplete behavior to any native `<input>` element
 * without imposing layout, wrapper markup, or form-control coupling.
 */
@Directive({
  selector: 'input[appAutocomplete]',
  exportAs: 'appAutocomplete',
  standalone: true,
  host: {
    role: 'combobox',
    'aria-autocomplete': 'list',
    '[attr.aria-expanded]': 'isPanelOpen()',
    '(focus)': 'onFocus()',
    '(input)': 'onInput($any($event.target).value)',
    '(keydown)': 'onKeydown($event)',
    '(blur)': 'onBlur()',
  },
})
export class AutocompleteDirective implements OnDestroy {
  /** Candidate strings available for predictive suggestions. */
  readonly options = input<readonly string[]>([], { alias: 'appAutocomplete' });

  /** Optional anchor element used to position and size the overlay (defaults to the host input). */
  readonly anchor = input<ElementRef<HTMLElement> | HTMLElement | null | undefined>(undefined, {
    alias: 'autocompleteAnchor',
  });

  /** Built-in visual density and surface preset for the floating panel. */
  readonly panelPreset = input<AutocompletePanelPreset | undefined>(undefined, {
    alias: 'autocompletePanelPreset',
  });

  /** Optional CSS class or list of classes applied to the overlay pane for custom styling. */
  readonly panelClass = input<string | readonly string[]>('', {
    alias: 'autocompletePanelClass',
  });

  /** Whether the overlay width matches the anchor element width (defaults to `true`). */
  readonly isMatchAnchorWidth = input<boolean>(true, {
    alias: 'autocompleteMatchAnchorWidth',
  });

  /** Optional minimum width in pixels for the overlay panel. */
  readonly minWidth = input<number | undefined>(undefined, {
    alias: 'autocompleteMinWidth',
  });

  /** Vertical gap in pixels between the anchor element and the overlay panel. */
  readonly offsetY = input<number>(2, { alias: 'autocompleteOffsetY' });

  /** Filtering mode (`'prefix'` or `'contains'`). */
  readonly matchMode = input<AutocompleteMatchMode>('contains', {
    alias: 'autocompleteMatchMode',
  });

  /** Optional normalizer applied to the input value before matching. */
  readonly normalizeQuery = input<(raw: string) => string>((raw) => raw.trim().toLowerCase(), {
    alias: 'autocompleteNormalize',
  });

  /** Maximum number of visible suggestions (`undefined` shows all matches). */
  readonly maxSuggestions = input<number | undefined>(undefined, {
    alias: 'autocompleteMaxSuggestions',
  });

  /** Whether typing non-empty text automatically opens the suggestions popup. */
  readonly isOpenOnInput = input<boolean>(true, { alias: 'autocompleteOpenOnInput' });

  /** Whether focusing the input automatically opens the suggestions popup. */
  readonly isOpenOnFocus = input<boolean>(false, { alias: 'autocompleteOpenOnFocus' });

  /** Emitted when a suggestion is selected via click or `Enter`. */
  readonly optionSelected = output<string>({ alias: 'autocompleteSelected' });

  private readonly hostRef = inject<ElementRef<HTMLInputElement>>(ElementRef);
  private readonly overlay = inject(Overlay);

  private overlayRef: OverlayRef | null = null;
  private panelRef: ComponentRef<AutocompletePanelComponent> | null = null;
  private blurTimeoutId: ReturnType<typeof setTimeout> | null = null;

  private readonly query = signal<string>('');
  private readonly isShowingAll = signal<boolean>(false);
  private readonly highlightedIndex = signal<number>(-1);

  /** Whether the suggestions overlay is currently open. */
  readonly isPanelOpen = signal<boolean>(false);

  /** Effective panel preset derived from explicit preset input or legacy panelClass names. */
  private readonly resolvedPreset = computed<AutocompletePanelPreset>(() => {
    const explicit = this.panelPreset();
    if (explicit) {
      return explicit;
    }

    const rawClasses = this.panelClass();
    const classList = Array.isArray(rawClasses) ? rawClasses : [rawClasses];
    if (classList.includes('mat-field-autocomplete-panel')) {
      return 'mat-field';
    }
    if (classList.includes('table-filter-autocomplete-panel')) {
      return 'table-filter';
    }
    return 'default';
  });

  /** Filtered suggestions matching the active query and configuration. */
  readonly visibleOptions = computed<readonly string[]>(() => {
    const all = this.options();
    if (all.length === 0) {
      return [];
    }

    let filtered: readonly string[];
    if (this.isShowingAll()) {
      filtered = all;
    } else {
      const normalized = this.normalizeQuery()(this.query());
      if (!normalized) {
        filtered = all;
      } else if (this.matchMode() === 'prefix') {
        filtered = all.filter((item) => item.toLowerCase().startsWith(normalized));
      } else {
        filtered = all.filter((item) => item.toLowerCase().includes(normalized));
      }
    }

    const limit = this.maxSuggestions();
    return limit !== undefined ? filtered.slice(0, limit) : filtered;
  });

  constructor() {
    // Sync reactive signals into the floating panel component while open
    effect(() => {
      const opts = this.visibleOptions();
      const idx = this.highlightedIndex();
      const preset = this.resolvedPreset();

      if (!this.isPanelOpen()) {
        return;
      }

      if (opts.length === 0) {
        this.close();
        return;
      }

      if (this.panelRef) {
        this.panelRef.setInput('options', opts);
        this.panelRef.setInput('highlightedIndex', idx);
        this.panelRef.setInput('preset', preset);
      }
    });
  }

  ngOnDestroy(): void {
    this.clearBlurTimeout();
    this.detachOverlay();
  }

  /**
   * Opens the overlay showing all candidate options unfiltered (e.g., from a dropdown arrow button).
   */
  openAll(): void {
    this.clearBlurTimeout();
    this.isShowingAll.set(true);
    this.open(-1);
    this.hostRef.nativeElement.focus();
  }

  /**
   * Toggles the unfiltered options dropdown panel.
   *
   * @param event Optional pointer/click event to stop from bubbling.
   */
  toggleAll(event?: Event): void {
    event?.preventDefault();
    event?.stopPropagation();

    if (this.isPanelOpen()) {
      this.close();
      return;
    }

    this.openAll();
  }

  /**
   * Closes the suggestions overlay and resets transient highlight state.
   */
  close(): void {
    this.isPanelOpen.set(false);
    this.isShowingAll.set(false);
    this.highlightedIndex.set(-1);
    this.detachOverlay();
  }

  protected onFocus(): void {
    this.clearBlurTimeout();
    this.query.set(this.hostRef.nativeElement.value);

    if (this.isOpenOnFocus() && this.visibleOptions().length > 0) {
      this.open(this.query().trim().length > 0 ? 0 : -1);
    }
  }

  protected onInput(raw: string): void {
    this.isShowingAll.set(false);
    this.query.set(raw);

    if (!this.isOpenOnInput()) {
      return;
    }

    if (raw.trim().length > 0 && this.visibleOptions().length > 0) {
      this.open(0);
    } else {
      this.close();
    }
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (!this.isPanelOpen()) {
      if (event.key === 'ArrowDown' && this.options().length > 0) {
        event.preventDefault();
        this.query.set(this.hostRef.nativeElement.value);
        if (!this.query().trim()) {
          this.isShowingAll.set(true);
        }
        this.open(0);
      }
      return;
    }

    const opts = this.visibleOptions();
    if (opts.length === 0) {
      return;
    }

    const current = this.highlightedIndex();

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      this.highlightedIndex.set((current + 1) % opts.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      this.highlightedIndex.set(current <= 0 ? opts.length - 1 : current - 1);
    } else if (event.key === 'Enter' && current >= 0 && current < opts.length) {
      event.preventDefault();
      this.selectOption(opts[current]);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      this.close();
    }
  }

  protected onBlur(): void {
    this.clearBlurTimeout();
    this.blurTimeoutId = setTimeout(() => {
      this.close();
    }, 120);
  }

  private selectOption(option: string): void {
    this.clearBlurTimeout();
    this.query.set(option);

    // Update the native input and dispatch a standard 'input' event so Signal Forms,
    // Reactive Forms, and (input) listeners stay synchronized automatically.
    const inputEl = this.hostRef.nativeElement;
    inputEl.value = option;
    inputEl.dispatchEvent(new Event('input', { bubbles: true }));

    this.optionSelected.emit(option);
    this.close();
  }

  private open(initialHighlight: number): void {
    const rawAnchor = this.anchor();
    const anchorEl =
      rawAnchor instanceof ElementRef
        ? rawAnchor.nativeElement
        : (rawAnchor ?? this.hostRef.nativeElement);
    const opts = this.visibleOptions();
    if (opts.length === 0) {
      return;
    }

    this.highlightedIndex.set(initialHighlight);
    this.isPanelOpen.set(true);
    this.detachOverlay();

    const anchorWidth = Math.round(anchorEl.getBoundingClientRect().width);
    const minPanelWidth = this.minWidth();
    const resolvedWidth = this.isMatchAnchorWidth()
      ? minPanelWidth !== undefined
        ? Math.max(anchorWidth, minPanelWidth)
        : anchorWidth
      : undefined;

    const gap = this.offsetY();
    const customClasses = this.panelClass();
    const resolvedPanelClass = Array.isArray(customClasses)
      ? [...customClasses]
      : customClasses
        ? [customClasses]
        : [];

    const positionStrategy = this.overlay
      .position()
      .flexibleConnectedTo(anchorEl)
      .withPositions([
        {
          originX: 'start',
          originY: 'bottom',
          overlayX: 'start',
          overlayY: 'top',
          offsetY: gap,
        },
        {
          originX: 'start',
          originY: 'top',
          overlayX: 'start',
          overlayY: 'bottom',
          offsetY: -gap,
        },
      ]);

    const ref = this.overlay.create({
      positionStrategy,
      scrollStrategy: this.overlay.scrollStrategies.reposition(),
      hasBackdrop: false,
      panelClass: resolvedPanelClass,
      width: resolvedWidth,
      minWidth: minPanelWidth,
    });

    const portal = new ComponentPortal(AutocompletePanelComponent);
    const compRef = ref.attach(portal);
    compRef.setInput('options', opts);
    compRef.setInput('highlightedIndex', initialHighlight);
    compRef.setInput('preset', this.resolvedPreset());
    compRef.instance.optionSelected.subscribe((selected) => this.selectOption(selected));

    this.overlayRef = ref;
    this.panelRef = compRef;
  }

  private detachOverlay(): void {
    this.panelRef = null;
    if (this.overlayRef) {
      this.overlayRef.detach();
      this.overlayRef.dispose();
      this.overlayRef = null;
    }
  }

  private clearBlurTimeout(): void {
    if (this.blurTimeoutId !== null) {
      clearTimeout(this.blurTimeoutId);
      this.blurTimeoutId = null;
    }
  }
}
