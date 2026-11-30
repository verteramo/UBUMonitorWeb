/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { inject } from '@angular/core';
import { MatSnackBar, MatSnackBarConfig } from '@angular/material/snack-bar';

/**
 * Composable providing snackbar notification capabilities.
 *
 * @param baseConfig Optional default configuration applied to all snackbars triggered by the returned function.
 * @returns Function that displays a snackbar notification with optional per-call overrides.
 */
export function useSnack(baseConfig?: Partial<MatSnackBarConfig>) {
  const snackBar = inject(MatSnackBar);

  /**
   * Displays a snackbar notification (defaults to 5 seconds at bottom-center).
   *
   * @param message Text message displayed inside the snackbar.
   * @param action Optional label for the action button.
   * @param overrideConfig Optional configuration overriding {@link baseConfig} for this invocation.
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
