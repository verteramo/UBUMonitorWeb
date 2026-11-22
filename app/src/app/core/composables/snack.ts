/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { inject } from '@angular/core';
import { MatSnackBar, MatSnackBarConfig } from '@angular/material/snack-bar';

/**
 * Configurable composable function that provides snackbar notification capabilities.
 *
 * @param baseConfig Optional base configuration applied to all snackbars triggered by returned function.
 * @returns Function to display a snackbar notification with optional per-call overrides.
 */
export function useSnack(baseConfig?: Partial<MatSnackBarConfig>) {
  const snackBar = inject(MatSnackBar);

  /**
   * Displays a toast notification (snackbar).
   * Defaults to a 5-second duration positioned at bottom center of viewport.
   *
   * @param message Text message to display inside snackbar.
   * @param action Optional label for snackbar action button.
   * @param overrideConfig Optional configuration that overrides base configuration for this specific invocation.
   */
  return (message: string, action?: string, overrideConfig?: Partial<MatSnackBarConfig>) => {
    snackBar.open(message, action, {
      duration: 5000,
      verticalPosition: 'bottom',
      horizontalPosition: 'center',
      ...baseConfig,
      ...overrideConfig,
    });
  };
}
