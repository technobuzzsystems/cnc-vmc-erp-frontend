import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { Observable, catchError, throwError } from 'rxjs';
import { AuthService } from './auth.service';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root',
})
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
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

  /** Fetch an authenticated server-side PDF from /api/pdf/* and open in a new tab */
  openPdf(path: string): void {
    this.http
      .get(`${this.baseUrl}/${path}`, {
        headers: this.getHeaders(),
        responseType: 'blob',
      })
      .subscribe({
        next: (blob) => {
          const url = URL.createObjectURL(blob);
          window.open(url, '_blank');
          setTimeout(() => URL.revokeObjectURL(url), 60_000);
        },
        error: (err) => {
          console.error('Failed to open PDF:', err);
          alert('Failed to generate PDF document.');
        },
      });
  }

  private handleAuthError<T>(error: HttpErrorResponse): Observable<T> {
    return throwError(() => error);
  }
}
