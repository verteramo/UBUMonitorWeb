/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { inject, Service } from '@angular/core';
import { UserPreferencesStore } from '@core/stores/user-preferences.store';
import { matchesShortcut, ShortcutAction } from '@core/utils/shortcut.util';

/**
 * Service managing global keyboard shortcuts and dispatching actions configured in user preferences.
 */
@Service()
export class ShortcutsService {
  private readonly preferencesStore = inject(UserPreferencesStore);
  private readonly actionHandlers = new Map<ShortcutAction, () => void>();

  /**
   * Registers callback handler for specific shortcut action.
   *
   * @param action Shortcut action identifier.
   * @param handler Function executed when shortcut triggers.
   * @returns Cleanup function that unregisters handler.
   */
  register(action: ShortcutAction, handler: () => void): () => void {
    this.actionHandlers.set(action, handler);
    return () => {
      if (this.actionHandlers.get(action) === handler) {
        this.actionHandlers.delete(action);
      }
    };
  }

  /**
   * Processes incoming {@link KeyboardEvent} and executes matching handler if active.
   * Ignores events originating from editable form controls (`INPUT`, `TEXTAREA`, `SELECT`, or `contentEditable` elements).
   *
   * @param event Native {@link KeyboardEvent} to evaluate.
   * @returns `true` if matching shortcut was found and handled; otherwise `false`.
   */
  handleKeyDown(event: KeyboardEvent): boolean {
    const target = event.target as HTMLElement | null;
    if (target) {
      const tagName = target.tagName;
      if (
        tagName === 'INPUT' ||
        tagName === 'TEXTAREA' ||
        tagName === 'SELECT' ||
        target.isContentEditable
      ) {
        return false;
      }
    }

    const shortcuts = this.preferencesStore.shortcuts();
    if (!shortcuts) {
      return false;
    }

    for (const [actionKey, config] of Object.entries(shortcuts)) {
      const action = actionKey as ShortcutAction;
      if (config && matchesShortcut(event, config)) {
        const handler = this.actionHandlers.get(action);
        if (handler) {
          event.preventDefault();
          event.stopPropagation();
          handler();
          return true;
        }
      }
    }

    return false;
  }
}
