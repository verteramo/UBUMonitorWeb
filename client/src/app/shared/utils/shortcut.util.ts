/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

/**
 * Supported keyboard shortcut action identifiers.
 */
export const SHORTCUT_ACTIONS = ['toggleSidenav', 'openSettings'] as const;

/**
 * Identifiers for all configurable keyboard shortcut actions.
 */
export type ShortcutAction = (typeof SHORTCUT_ACTIONS)[number];

/**
 * Metadata descriptor for displaying keyboard shortcut in UI and settings.
 */
export type ShortcutDescriptor = {
  id: ShortcutAction;
  label: string;
  description: string;
};

/**
 * Returns localized descriptors of available shortcut actions evaluated against
 * the active `$localize` table.
 */
export function getShortcutDescriptors(): readonly ShortcutDescriptor[] {
  return [
    {
      id: 'toggleSidenav',
      label: $localize`:@@shared.toggleSidebar:Toggle sidebar`,
      description: $localize`:@@shared.showOrHideThe:Show or hide the navigation sidebar`,
    },
    {
      id: 'openSettings',
      label: $localize`:@@shared.openSettings:Open settings`,
      description: $localize`:@@shared.openTheSettingsDialog:Open the settings dialog`,
    },
  ];
}

/**
 * Key combination definition for keyboard shortcut.
 */
export type ShortcutConfig = {
  /** `KeyboardEvent.key` or `KeyboardEvent.code` value (e.g., `'b'`, `'p'`, `'Escape'`). */
  key: string;
  /** Whether Control (or Command) key must be pressed. */
  ctrlKey?: boolean;
  /** Whether Alt / Option key must be pressed. */
  altKey?: boolean;
  /** Whether Shift key must be pressed. */
  shiftKey?: boolean;
  /** Optional Meta / Command key flag. */
  metaKey?: boolean;
};

/**
 * Dictionary of shortcut configurations keyed by {@link ShortcutAction}.
 */
export type ShortcutsState = Record<ShortcutAction, ShortcutConfig>;

/**
 * Default keyboard shortcut combinations keyed by action.
 */
export const DEFAULT_SHORTCUTS: ShortcutsState = {
  toggleSidenav: { key: 'b', ctrlKey: true },
  openSettings: { key: ',', ctrlKey: true },
};

/**
 * Formats {@link ShortcutConfig} into human-readable display string (e.g., `"Ctrl + B"`).
 * Normalizes `ctrlKey`/`metaKey` into `"Ctrl"` prefix and formats spacebar key as `"Space"`.
 *
 * @param shortcut Shortcut key combination configuration.
 * @returns Human-readable shortcut label separated by `' + '`.
 */
export function formatShortcut(shortcut: ShortcutConfig): string {
  const parts: string[] = [];
  if (shortcut.ctrlKey || shortcut.metaKey) parts.push('Ctrl');
  if (shortcut.altKey) parts.push('Alt');
  if (shortcut.shiftKey) parts.push('Shift');

  let keyDisplay = shortcut.key.toUpperCase();
  if (shortcut.key === ' ') keyDisplay = 'Space';
  else if (shortcut.key === ',') keyDisplay = ',';
  else if (shortcut.key.length === 1) keyDisplay = shortcut.key.toUpperCase();

  parts.push(keyDisplay);
  return parts.join(' + ');
}

/**
 * Tests whether native {@link KeyboardEvent} matches {@link ShortcutConfig}.
 * Compares key case-insensitively against both `event.key` and `event.code` (including `'space'` alias)
 * and treats `ctrlKey` or `metaKey` interchangeably as primary command modifier.
 *
 * @param event Native {@link KeyboardEvent} to evaluate.
 * @param config Target shortcut key combination configuration.
 * @returns `true` if event key and modifier flags match configuration; otherwise `false`.
 */
export function matchesShortcut(event: KeyboardEvent, config: ShortcutConfig): boolean {
  const eventKey = event.key.toLowerCase();
  const configKey = config.key.toLowerCase();

  const isKeyMatch =
    eventKey === configKey ||
    event.code.toLowerCase() === configKey ||
    (configKey === 'space' && event.code === 'Space');

  const isCtrlMatch = Boolean(config.ctrlKey) === (event.ctrlKey || event.metaKey);
  const isAltMatch = Boolean(config.altKey) === event.altKey;
  const isShiftMatch = Boolean(config.shiftKey) === event.shiftKey;

  return isKeyMatch && isCtrlMatch && isAltMatch && isShiftMatch;
}
