/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { inject, Service } from '@angular/core';
import { UserStorageStore } from '@core/stores/user-storage.store';
import { matchesShortcut, ShortcutAction } from '@shared/utils/shortcut.util';

/**
 * Service managing global keyboard shortcuts and dispatching configured actions.
 */
@Service()
export class ShortcutsService {
  private readonly userStorageStore = inject(UserStorageStore);
  private readonly actionHandlers = new Map<ShortcutAction, () => void>();

  /**
   * Registers a callback handler for a shortcut action.
   *
   * @param action Shortcut action identifier.
   * @param handler Callback executed when the shortcut triggers.
   * @returns Cleanup function that unregisters the handler.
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
   * Evaluates a {@link KeyboardEvent} and executes its matching shortcut handler outside editable controls.
   *
   * @param event Keyboard event to evaluate.
   * @returns `true` if a shortcut matched and executed; otherwise `false`.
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

    const shortcuts = this.userStorageStore.shortcuts();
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
