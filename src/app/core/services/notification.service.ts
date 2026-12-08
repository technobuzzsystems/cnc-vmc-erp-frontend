import { Injectable, inject, signal } from '@angular/core';
import { DialogService } from './dialog.service';

export type SystemToastType = 'success' | 'info' | 'warning' | 'error';

export interface SystemToast {
  id: number;
  type: SystemToastType;
  title: string;
  message: string;
}

@Injectable({
  providedIn: 'root',
})
export class NotificationService {
  private readonly dialogs = inject(DialogService);
  private nextId = 1;
  private activeAlertMessages = new Set<string>();

  readonly toasts = signal<SystemToast[]>([]);

  success(message: string, duration = 3500): void {
    this.pushToast('success', 'Success', message, duration);
  }

  info(message: string, duration = 3500): void {
    this.pushToast('info', 'Notice', message, duration);
  }

  error(message: string, titleOrDuration?: string | number): void {
    const cleanMsg = String(message || 'Something went wrong. Please try again.').trim();
    const title = typeof titleOrDuration === 'string' && titleOrDuration.trim()
      ? titleOrDuration.trim()
      : 'Action Required';
    this.openAlertPopup('danger', title, cleanMsg);
  }

  warning(message: string, titleOrDuration?: string | number): void {
    const cleanMsg = String(message || '').trim();
    if (!cleanMsg) return;
    const title = typeof titleOrDuration === 'string' && titleOrDuration.trim()
      ? titleOrDuration.trim()
      : 'Warning';
    this.openAlertPopup('warning', title, cleanMsg);
  }

  dismissToast(id: number): void {
    this.toasts.update((list) => list.filter((t) => t.id !== id));
  }

  private pushToast(type: SystemToastType, title: string, message: string, duration: number): void {
    const cleanMsg = String(message || '').trim();
    if (!cleanMsg) return;
    const id = this.nextId++;
    this.toasts.update((list) => [...list.slice(-3), { id, type, title, message: cleanMsg }]);
    if (duration > 0) {
      setTimeout(() => this.dismissToast(id), duration);
    }
  }

  private openAlertPopup(tone: 'danger' | 'warning', title: string, message: string): void {
    const key = `${tone}:${message}`;
    if (this.activeAlertMessages.has(key)) return;
    this.activeAlertMessages.add(key);

    this.dialogs
      .alert({
        title,
        message,
        tone,
        confirmText: 'OK',
      })
      .subscribe({
        next: () => this.activeAlertMessages.delete(key),
        error: () => this.activeAlertMessages.delete(key),
      });
  }
}
