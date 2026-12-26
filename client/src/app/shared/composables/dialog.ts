/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { ComponentType } from '@angular/cdk/portal';
import { inject, TemplateRef } from '@angular/core';
import { MatDialog, MatDialogConfig, MatDialogRef } from '@angular/material/dialog';
import {
  ConfirmDialogComponent,
  ConfirmDialogData,
} from '@shared/dialogs/confirm-dialog.component';
import { InputDialogComponent, InputDialogData } from '@shared/dialogs/input-dialog.component';
import { map, Observable } from 'rxjs';

const DEFAULT_DIALOG_CONFIG: MatDialogConfig = {
  width: '90vw',
  maxWidth: '420px',
  panelClass: 'window-dialog',
};

/**
 * Composable providing standardized modal dialog helpers (`open`, `confirm`, and `prompt`).
 *
 * @param baseConfig Optional default configuration merged into all opened dialogs.
 * @returns Object exposing `open`, `confirm`, and `prompt` dialog openers.
 */
export function useDialog(baseConfig?: Partial<MatDialogConfig>) {
  const dialog = inject(MatDialog);
  const config: MatDialogConfig = {
    ...DEFAULT_DIALOG_CONFIG,
    ...baseConfig,
  };

  /**
   * Opens a component or template inside a Material dialog using standardized defaults.
   */
  const open = <T, D = unknown, R = unknown>(
    componentOrTemplateRef: ComponentType<T> | TemplateRef<T>,
    overrideConfig?: MatDialogConfig<D>,
  ): MatDialogRef<T, R> =>
    dialog.open<T, D, R>(componentOrTemplateRef, {
      ...config,
      ...overrideConfig,
    });

  /**
   * Opens a confirmation modal dialog and emits `true` only when confirmed.
   */
  const confirm = (
    data: ConfirmDialogData,
    overrideConfig?: Partial<MatDialogConfig>,
  ): Observable<boolean> =>
    open<ConfirmDialogComponent, ConfirmDialogData, boolean>(ConfirmDialogComponent, {
      ...overrideConfig,
      data,
    })
      .afterClosed()
      .pipe(map((result) => result === true));

  /**
   * Opens a text-input modal dialog and emits the trimmed value or `null` on cancel.
   */
  const prompt = (
    data: InputDialogData,
    overrideConfig?: Partial<MatDialogConfig>,
  ): Observable<string | null> =>
    open<InputDialogComponent, InputDialogData, string | null>(InputDialogComponent, {
      ...overrideConfig,
      data,
    })
      .afterClosed()
      .pipe(map((result) => result?.trim() || null));

  return { open, confirm, prompt };
}
