import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { Observable, catchError, throwError } from 'rxjs';
import { AuthService } from './auth.service';
import { PdfViewerService } from './pdf-viewer.service';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root',
})
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly pdfViewer = inject(PdfViewerService);
  private readonly baseUrl = environment.apiBaseUrl;

  private getHeaders(): HttpHeaders {
    let headers = new HttpHeaders();
    const token = this.auth.token();
    if (token) {
      headers = headers.set('Authorization', `Bearer ${token}`);
    }
    return headers;
  }

  get<T>(path: string, params?: any): Observable<T> {
    return this.http
      .get<T>(`${this.baseUrl}/${path}`, {
        headers: this.getHeaders(),
        params,
      })
      .pipe(catchError((error) => this.handleAuthError<T>(error)));
  }

  post<T>(path: string, body: any): Observable<T> {
    return this.http
      .post<T>(`${this.baseUrl}/${path}`, body, {
        headers: this.getHeaders(),
      })
      .pipe(catchError((error) => this.handleAuthError<T>(error)));
  }

  put<T>(path: string, body: any): Observable<T> {
    return this.http
      .put<T>(`${this.baseUrl}/${path}`, body, {
        headers: this.getHeaders(),
      })
      .pipe(catchError((error) => this.handleAuthError<T>(error)));
  }

  patch<T>(path: string, body: any = {}): Observable<T> {
    return this.http
      .patch<T>(`${this.baseUrl}/${path}`, body, {
        headers: this.getHeaders(),
      })
      .pipe(catchError((error) => this.handleAuthError<T>(error)));
  }

  delete<T>(path: string): Observable<T> {
    return this.http
      .delete<T>(`${this.baseUrl}/${path}`, {
        headers: this.getHeaders(),
      })
      .pipe(catchError((error) => this.handleAuthError<T>(error)));
  }

  uploadFile<T>(path: string, formData: FormData): Observable<T> {
    return this.http
      .post<T>(`${this.baseUrl}/${path}`, formData, {
        headers: this.getHeaders(),
      })
      .pipe(catchError((error) => this.handleAuthError<T>(error)));
  }

  /** Fetch an authenticated server-side PDF from /api/pdf/* and preview INSIDE the same window */
  openPdf(path: string, customTitle?: string): void {
    const inferredTitle =
      customTitle ||
      (path.includes('machine-time-report')
        ? 'Machine Execution Time Report'
        : path.includes('machine-time-summary')
        ? 'All Job Cards — Machine Execution Time Report'
        : path.includes('route-card')
        ? 'Job Card PDF'
        : path.includes('job-work-challan')
        ? 'Job-Work Challan / Slip PDF'
        : path.includes('qc-certificate')
        ? 'Final Inspection Certificate PDF'
        : path.includes('dispatch-pack')
        ? 'Delivery Challan / Packing List PDF'
        : path.includes('invoice')
        ? 'GST Tax Invoice PDF'
        : path.includes('quotation')
        ? 'Quotation PDF'
        : 'Document Preview');

    this.pdfViewer.startLoading(inferredTitle);

    this.http
      .get(`${this.baseUrl}/${path}`, {
        headers: this.getHeaders(),
        observe: 'response',
        responseType: 'blob',
      })
      .subscribe({
        next: (resp) => {
          const blob = resp.body;
          if (!blob) {
            this.pdfViewer.setError('Empty PDF response received from server.');
            return;
          }
          const cd = resp.headers.get('content-disposition') || '';
          const match = cd.match(/filename="?([^"]+)"?/i);
          const filename = match?.[1] || `${inferredTitle.replace(/[^a-zA-Z0-9_-]+/g, '-')}.pdf`;
          this.pdfViewer.openBlob(blob, inferredTitle, filename);
        },
        error: (err) => {
          console.error('Failed to open PDF:', err);
          this.pdfViewer.setError('Failed to generate PDF document. Please check server status and try again.');
        },
      });
  }

  private handleAuthError<T>(error: HttpErrorResponse): Observable<T> {
    return throwError(() => error);
  }
}
