/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { inject, Service } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import {
  ConfirmDialogComponent,
  ConfirmDialogData,
} from '@shared/components/confirm-dialog.component';
import { InputDialogComponent, InputDialogData } from '@shared/components/input-dialog.component';
import { map, Observable } from 'rxjs';

const DEFAULT_DIALOG_CONFIG = {
  width: '90vw',
  maxWidth: '420px',
  panelClass: 'window-dialog',
} as const;

/**
 * Convenience service for opening standardized modal dialogs.
 */
@Service()
export class DialogService {
  private readonly dialog = inject(MatDialog);

  confirm(data: ConfirmDialogData): Observable<boolean> {
    return this.dialog
      .open<ConfirmDialogComponent, ConfirmDialogData, boolean>(ConfirmDialogComponent, {
        ...DEFAULT_DIALOG_CONFIG,
        data,
      })
      .afterClosed()
      .pipe(map((result) => result === true));
  }

  prompt(data: InputDialogData): Observable<string | null> {
    return this.dialog
      .open<InputDialogComponent, InputDialogData, string | null>(InputDialogComponent, {
        ...DEFAULT_DIALOG_CONFIG,
        data,
      })
      .afterClosed()
      .pipe(map((result) => result?.trim() || null));
  }
}
