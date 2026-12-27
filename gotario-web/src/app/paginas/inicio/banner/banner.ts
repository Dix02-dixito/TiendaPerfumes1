import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, OnInit, computed, inject, input, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin, of, catchError, map } from 'rxjs';
import { BannerPanel, ML_DESTACADO, Perfume, presentacion } from '../../../core/api.modelos';
import { CarritoService } from '../../../core/carrito.service';
import { FlyService } from '../../../core/vuelo.service';
import { TiendaService } from '../../../core/tienda.service';
import { ToastService } from '../../../core/avisos.service';
import { MoneyPipe } from '../../../compartido/soles.pipe';
import { AutoCrop } from '../../../compartido/recorte-auto';

const limitar = (n: number) => Math.max(-1, Math.min(1, n));

/** Perfume con notas opcionales, sin importar cómo las llame tu API */
type ConNotas = Perfume & { notas?: unknown; notasOlfativas?: unknown };

@Component({
  selector: 'app-hero',
  imports: [RouterLink, MoneyPipe, AutoCrop],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './banner.html',
  styleUrl: './banner.scss',
})
export class Hero implements OnInit {
  readonly tienda = inject(TiendaService);
  private carrito = inject(CarritoService);
  private fly = inject(FlyService);
  private toast = inject(ToastService);
  private destroyRef = inject(DestroyRef);
  private frascoEl = viewChild<ElementRef<HTMLImageElement>>('frasco');

  readonly paneles = input.required<BannerPanel[]>();
  readonly ordenados = computed(() =>
    [...this.paneles()].filter(p => p.productoActivo !== false).sort((a, b) => a.orden - b.orden));
  readonly idx = signal(0);
  readonly actual = computed(() => this.ordenados()[this.idx()] ?? this.ordenados()[0]);
  private perfumes = signal(new Map<number, Perfume>());

  /** El título ocupa casi todo el ancho sin importar su largo */
  readonly tamano = computed(() => {
    const b = this.actual();
    const t = b?.titulo || (b ? this.perfume(b)?.nombre : '') || '';
    return Math.min(19, 160 / Math.max(6, t.length));
  });
  readonly px = signal(0);
  readonly py = signal(0);
  readonly pedirPermiso = signal(false);
  readonly enviando = signal(false);
  readonly destacado = ML_DESTACADO;
  private timer?: ReturnType<typeof setInterval>;

  ngOnInit() {
    // Lee de tu API el perfume de cada panel (precio, notas y foto)
    const ids = [...new Set(this.ordenados().map(p => p.productoId).filter((x): x is number => !!x))];
    if (ids.length) {
      forkJoin(ids.map(id => this.tienda.producto(id).pipe(map(d => d.producto), catchError(() => of(null)))))
        .subscribe(lista => this.perfumes.set(new Map(lista.filter((p): p is Perfume => !!p).map(p => [p.id, p]))));
    }

    this.programar();
    this.destroyRef.onDestroy(() => clearInterval(this.timer));

    // Inclinación solo en celulares (en PC se usa el mouse)
    if (typeof DeviceOrientationEvent === 'undefined' || !matchMedia('(pointer: coarse)').matches) return;
    const DOE = DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> };
    if (typeof DOE.requestPermission === 'function') this.pedirPermiso.set(true); // iPhone
    else this.escucharInclinacion();
  }

  perfume(b: BannerPanel): Perfume | undefined {
    return b.productoId ? this.perfumes().get(b.productoId) : undefined;
  }

  /** Foto del frasco: la subida en el banner o, si no hay, la del perfume */
  frascoSrc(b: BannerPanel): string {
    const id = b.imagenId ?? this.perfume(b)?.imagenId;
    return id ? this.tienda.imagen(id) : '';
  }

  /** Precio de 5 ml si hay stock; null si está agotado */
  precio5(p: Perfume): number | null {
    const x = presentacion(p, ML_DESTACADO);
    return x && x.stock > 0 ? x.precioFinal : null;
  }

  /** true si el perfume está cargado y no tiene stock en 5 ml */
  agotado(p?: Perfume): boolean {
    return !!p && this.precio5(p) === null;
  }

  /** Hasta 3 notas. Acepta texto ("Vainilla, Lavanda") o lista ([{nombre}] o ["..."]) */
  notas(p?: Perfume): string[] {
    if (!p) return [];
    const raw = (p as ConNotas).notas ?? (p as ConNotas).notasOlfativas ?? '';
    const lista: string[] = Array.isArray(raw)
      ? raw.map(n => (typeof n === 'string' ? n : (n as { nombre?: string })?.nombre ?? ''))
      : String(raw).split(/[,;·\n]/);
    return lista.map(s => s.trim()).filter(Boolean).slice(0, 3);
  }

  private programar() {
    clearInterval(this.timer);
    if (this.ordenados().length > 1) {
      this.timer = setInterval(() => this.idx.update(i => (i + 1) % this.ordenados().length), 8000);
    }
  }
  ir(i: number) { this.idx.set(i); this.programar(); }

  mover(e: PointerEvent) {
    if (e.pointerType !== 'mouse') return;
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    this.px.set(limitar(((e.clientX - r.left) / r.width) * 2 - 1));
    this.py.set(limitar(((e.clientY - r.top) / r.height) * 2 - 1));
  }
  centrar() { this.px.set(0); this.py.set(0); }

  activarInclinacion() {
    const DOE = DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> };
    DOE.requestPermission?.()
      .then(r => { if (r === 'granted') this.escucharInclinacion(); })
      .finally(() => this.pedirPermiso.set(false));
  }

  private escucharInclinacion() {
    const fn = (e: DeviceOrientationEvent) => {
      this.px.set(limitar((e.gamma ?? 0) / 25));
      this.py.set(limitar(((e.beta ?? 45) - 45) / 25));
    };
    window.addEventListener('deviceorientation', fn);
    this.destroyRef.onDestroy(() => window.removeEventListener('deviceorientation', fn));
  }

  agregar(id: number) {
    if (this.enviando()) return;
    this.enviando.set(true);
    this.carrito.agregarProducto(id, ML_DESTACADO).subscribe({
      next: () => {
        this.enviando.set(false);
        this.fly.volar(this.frascoEl()?.nativeElement).then(() => this.carrito.abierto.set(true));
      },
      error: (e: Error) => { this.enviando.set(false); this.toast.show(e.message, 'err'); },
    });
  }
}