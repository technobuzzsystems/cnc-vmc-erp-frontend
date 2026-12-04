import { Component, ElementRef, HostListener, ViewChild, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { PdfViewerService } from '../../../core/services/pdf-viewer.service';

@Component({
  selector: 'app-pdf-viewer-modal',
  standalone: true,
  imports: [CommonModule],
  template: `
    @if (viewer.isOpen()) {
      <div
        class="fixed inset-0 z-[120] bg-slate-950/90 flex items-center justify-center p-0"
        (click)="viewer.close()"
      >
        <div
          class="bg-white shadow-2xl w-screen h-screen flex flex-col overflow-hidden"
          (click)="$event.stopPropagation()"
        >
          <!-- Modal Header Toolbar -->
          <div class="px-5 py-3.5 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-3 shrink-0">
            <div class="min-w-0">
              <p class="text-[10px] font-bold uppercase tracking-widest text-emerald-300">Production Document Preview</p>
              <h2 class="text-sm sm:text-base font-extrabold truncate">{{ viewer.title() }}</h2>
            </div>

            <div class="flex items-center gap-2">
              @if (viewer.safeUrl()) {
                <button
                  type="button"
                  (click)="printPdf()"
                  class="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer transition-colors"
                >
                  🖨 Print
                </button>
                <button
                  type="button"
                  (click)="viewer.download()"
                  class="px-3.5 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold cursor-pointer transition-colors"
                >
                  ⬇ Download PDF
                </button>
              }
              <button
                type="button"
                (click)="viewer.close()"
                class="px-3 py-1.5 rounded-xl bg-rose-600/90 hover:bg-rose-600 text-white text-xs font-extrabold cursor-pointer transition-colors"
                title="Close (Esc)"
              >
                ✕ Close
              </button>
            </div>
          </div>

          <!-- PDF Viewport -->
          <div class="flex-1 bg-slate-200 relative min-h-0">
            @if (viewer.loading()) {
              <div class="absolute inset-0 flex flex-col items-center justify-center gap-2 text-slate-600">
                <div class="w-8 h-8 border-4 border-slate-300 border-t-emerald-600 rounded-full animate-spin"></div>
                <p class="text-xs font-bold">Generating PDF preview...</p>
              </div>
            } @else if (viewer.error(); as err) {
              <div class="absolute inset-0 flex flex-col items-center justify-center p-6 text-center space-y-3">
                <p class="text-sm font-bold text-rose-700">{{ err }}</p>
                <button
                  type="button"
                  (click)="viewer.close()"
                  class="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer"
                >
                  Close Preview
                </button>
              </div>
            } @else if (viewer.safeUrl(); as url) {
              <iframe
                #pdfFrame
                [src]="url"
                class="w-full h-full border-0 bg-white"
                title="PDF Document Preview"
              ></iframe>
            }
          </div>
        </div>
      </div>
    }
  `,
})
export class PdfViewerModalComponent {
  readonly viewer = inject(PdfViewerService);

  @ViewChild('pdfFrame') pdfFrame?: ElementRef<HTMLIFrameElement>;

  @HostListener('document:keydown.escape')
  onEsc(): void {
    if (this.viewer.isOpen()) {
      this.viewer.close();
    }
  }

  printPdf(): void {
    try {
      const win = this.pdfFrame?.nativeElement?.contentWindow;
      if (win) {
        win.focus();
        win.print();
        return;
      }
    } catch {
      // Fallback to download if browser blocks iframe print
    }
    this.viewer.download();
  }
}
