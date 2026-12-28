import { Injectable, inject, signal } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, shareReplay, tap } from 'rxjs';
import { API_URL } from './api.config';
import {
  Configuracion,
  DetallePack,
  DetalleProducto,
  FiltrosCatalogo,
  Inicio,
  MarcaDto,
  Pack,
  Pagina,
  Perfume,
} from './api.modelos';

@Injectable({ providedIn: 'root' })
export class TiendaService {
  private http = inject(HttpClient);
  private api = inject(API_URL);

  /** Configuración disponible para toda la tienda (envío gratis, tamaños…) */
  readonly config = signal<Configuracion>({
    moneda: 'PEN',
    envioGratisDesde: 149,
    tamanos: [3, 5, 10],
    descuentoPack: 10,
  });

  private marcas$?: Observable<MarcaDto[]>;
  readonly estadoConfig = signal<'cargando' | 'listo' | 'error'>('cargando');
  private config$?: Observable<Configuracion>;

  imagen(id?: number | null): string {
    return id ? `${this.api}/imagenes/${id}` : '';
  }

  productos(f: FiltrosCatalogo = {}): Observable<Pagina<Perfume>> {
    let params = new HttpParams();
    for (const [k, v] of Object.entries(f))
      if (v !== undefined && v !== null && v !== '') params = params.set(k, String(v));
    return this.http.get<Pagina<Perfume>>(`${this.api}/productos`, { params });
  }
  producto(id: number) {
    return this.http.get<DetalleProducto>(`${this.api}/productos/${id}`);
  }
  packs(pagina = 1) {
    return this.http.get<Pagina<Pack>>(`${this.api}/packs`, { params: { pagina } });
  }
  pack(id: number, ml?: number) {
    return this.http.get<DetallePack>(`${this.api}/packs/${id}`, { params: ml ? { ml } : {} });
  }
  readonly nuevos = signal(new Set<number>());
  inicio() {
    return this.http
      .get<Inicio>(`${this.api}/inicio`)
      .pipe(tap((d) => this.nuevos.set(new Set(d.novedades.map((n) => n.producto.id)))));
  }

  invalidarMarcas() { this.marcas$ = undefined; }

  marcas() {
    return (this.marcas$ ??= this.http.get<MarcaDto[]>(`${this.api}/marcas`).pipe(shareReplay(1)));
  }

  cargarConfig() {
    return (this.config$ ??= this.http.get<Configuracion>(`${this.api}/configuracion`).pipe(
      tap({
        subscribe: () => this.estadoConfig.set('cargando'),
        next: (c) => {
          this.config.set(c);
          this.estadoConfig.set('listo');
        },
        error: () => this.estadoConfig.set('error'),
      }),
      shareReplay(1),
    ));
  }
}
