import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NotificationService, SystemToast } from '../../../core/services/notification.service';

@Component({
  selector: 'app-system-toast',
  standalone: true,
  imports: [CommonModule],
  template: `
    @if (notify.toasts().length > 0) {
      <div
        class="fixed top-5 right-5 z-[2000] flex flex-col gap-2.5 w-full max-w-sm pointer-events-none px-3 sm:px-0"
        aria-live="polite"
        aria-atomic="true"
      >
        @for (toast of notify.toasts(); track toast.id) {
          <div
            class="pointer-events-auto flex items-start gap-3 rounded-2xl bg-white border shadow-xl px-4 py-3.5 transition-all"
            [ngClass]="cardClass(toast)"
            style="animation: sysToastIn 0.2s ease-out;"
          >
            <div
              class="w-9 h-9 rounded-full flex items-center justify-center shrink-0 mt-0.5"
              [ngClass]="iconBadgeClass(toast)"
            >
              <span class="material-symbols-outlined text-[20px]">{{ iconName(toast) }}</span>
            </div>
            <div class="flex-1 min-w-0">
              <p class="text-xs font-extrabold uppercase tracking-wide" [ngClass]="titleClass(toast)">
                {{ toast.title }}
              </p>
              <p class="text-sm font-medium text-slate-700 leading-snug mt-0.5 break-words">
                {{ toast.message }}
              </p>
            </div>
            <button
              type="button"
              (click)="notify.dismissToast(toast.id)"
              class="w-7 h-7 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
              aria-label="Close notification"
            >
              <span class="material-symbols-outlined text-[18px]">close</span>
            </button>
          </div>
        }
      </div>
    }
  `,
  styles: [`
    @keyframes sysToastIn {
      from { opacity: 0; transform: translateY(-8px) scale(0.97); }
      to { opacity: 1; transform: none; }
    }
  `],
})
export class SystemToastComponent {
  readonly notify = inject(NotificationService);

  cardClass(toast: SystemToast): string {
    switch (toast.type) {
      case 'success':
        return 'border-emerald-200 ring-1 ring-emerald-500/10';
      case 'warning':
        return 'border-amber-200 ring-1 ring-amber-500/10';
      case 'error':
        return 'border-rose-200 ring-1 ring-rose-500/10';
      default:
        return 'border-blue-200 ring-1 ring-blue-500/10';
    }
  }

  iconBadgeClass(toast: SystemToast): string {
    switch (toast.type) {
      case 'success':
        return 'bg-emerald-50 text-emerald-600';
      case 'warning':
        return 'bg-amber-50 text-amber-600';
      case 'error':
        return 'bg-rose-50 text-rose-600';
      default:
        return 'bg-blue-50 text-blue-600';
    }
  }

  titleClass(toast: SystemToast): string {
    switch (toast.type) {
      case 'success':
        return 'text-emerald-700';
      case 'warning':
        return 'text-amber-700';
      case 'error':
        return 'text-rose-700';
      default:
        return 'text-blue-700';
    }
  }

  iconName(toast: SystemToast): string {
    switch (toast.type) {
      case 'success':
        return 'check_circle';
      case 'warning':
        return 'warning';
      case 'error':
        return 'error';
      default:
        return 'info';
    }
  }
}
