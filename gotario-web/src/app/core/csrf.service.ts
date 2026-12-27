import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map, shareReplay } from 'rxjs';
import { API_URL } from './api.config';

export interface CsrfInfo { headerName: string; token: string; }

@Injectable({ providedIn: 'root' })
export class CsrfService {
  private http = inject(HttpClient);
  private api = inject(API_URL);
  private cache$?: Observable<CsrfInfo>;

  /** Pide el token una vez y lo reutiliza; con force=true pide uno nuevo (por ejemplo, tras iniciar sesión) */
  get(force = false): Observable<CsrfInfo> {
    if (force || !this.cache$) {
      this.cache$ = this.http.get<Record<string, string>>(`${this.api}/csrf`).pipe(
        map(r => ({ headerName: r['headerName'] ?? 'X-XSRF-TOKEN', token: r['token'] ?? '' })),
        shareReplay(1),
      );
    }
    return this.cache$;
  }
}