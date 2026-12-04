import { Injectable, inject, signal } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';

@Injectable({
  providedIn: 'root',
})
export class PdfViewerService {
  private readonly sanitizer = inject(DomSanitizer);

  isOpen = signal(false);
  loading = signal(false);
  title = signal('Document Preview');
  filename = signal('document.pdf');
  error = signal<string | null>(null);
  safeUrl = signal<SafeResourceUrl | null>(null);

  private currentObjectUrl: string | null = null;

  startLoading(title = 'Document Preview'): void {
    this.cleanupBlob();
    this.title.set(title);
    this.error.set(null);
    this.loading.set(true);
    this.isOpen.set(true);
  }

  openBlob(blob: Blob, title = 'Document Preview', filename = 'document.pdf'): void {
    this.cleanupBlob();
    const pdfBlob = blob.type === 'application/pdf' ? blob : new Blob([blob], { type: 'application/pdf' });
    const url = URL.createObjectURL(pdfBlob);
    this.currentObjectUrl = url;
    this.title.set(title);
    this.filename.set(filename);
    this.safeUrl.set(this.sanitizer.bypassSecurityTrustResourceUrl(`${url}#toolbar=1&navpanes=0&view=FitH`));
    this.error.set(null);
    this.loading.set(false);
    this.isOpen.set(true);
  }

  setError(message: string): void {
    this.loading.set(false);
    this.error.set(message);
  }

  download(): void {
    if (!this.currentObjectUrl) return;
    const a = document.createElement('a');
    a.href = this.currentObjectUrl;
    a.download = this.filename() || 'document.pdf';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  close(): void {
    this.isOpen.set(false);
    this.loading.set(false);
    this.error.set(null);
    this.cleanupBlob();
  }

  private cleanupBlob(): void {
    if (this.currentObjectUrl) {
      URL.revokeObjectURL(this.currentObjectUrl);
      this.currentObjectUrl = null;
    }
    this.safeUrl.set(null);
  }
}
