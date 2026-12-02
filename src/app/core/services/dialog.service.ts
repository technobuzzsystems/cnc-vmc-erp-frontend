import { Injectable, inject } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { Observable, map } from 'rxjs';
import {
  ConfirmDialogComponent,
  ConfirmDialogData,
} from '../../shared/components/confirm-dialog/confirm-dialog.component';

@Injectable({ providedIn: 'root' })
export class DialogService {
  private readonly dialog = inject(MatDialog);

  confirm(data: ConfirmDialogData | string): Observable<boolean> {
    const payload: ConfirmDialogData = typeof data === 'string'
      ? { title: 'Please confirm', message: data }
      : data;

    return this.open({
      kind: 'confirm',
      tone: payload.tone || 'success',
      confirmText: payload.confirmText || 'Confirm',
      cancelText: payload.cancelText || 'Cancel',
      ...payload,
    }).pipe(map((result) => result === true));
  }

  alert(data: ConfirmDialogData | string): Observable<boolean> {
    const payload: ConfirmDialogData = typeof data === 'string'
      ? { title: 'Notice', message: data }
      : data;

    return this.open({
      kind: 'alert',
      tone: payload.tone || 'primary',
      confirmText: payload.confirmText || 'OK',
      ...payload,
    }).pipe(map(() => true));
  }

  prompt(data: ConfirmDialogData | string): Observable<string | null> {
    const payload: ConfirmDialogData = typeof data === 'string'
      ? { title: 'Please enter a value', message: data }
      : data;

    return this.open({
      kind: 'prompt',
      tone: payload.tone || 'warning',
      confirmText: payload.confirmText || 'Submit',
      cancelText: payload.cancelText || 'Cancel',
      promptRequired: payload.promptRequired !== false,
      ...payload,
    }).pipe(map((result) => (typeof result === 'string' ? result : null)));
  }

  private open(data: ConfirmDialogData): Observable<boolean | string | null | undefined> {
    return this.dialog.open(ConfirmDialogComponent, {
      width: '440px',
      maxWidth: 'calc(100vw - 2rem)',
      panelClass: 'app-confirm-dialog-panel',
      backdropClass: 'app-confirm-dialog-backdrop',
      autoFocus: 'dialog',
      restoreFocus: true,
      disableClose: true,
      enterAnimationDuration: '180ms',
      exitAnimationDuration: '120ms',
      data,
    }).afterClosed();
  }
}
