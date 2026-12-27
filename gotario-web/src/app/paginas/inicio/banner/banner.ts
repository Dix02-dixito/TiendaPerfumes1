import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, OnInit, computed, inject, input, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BannerPanel, ML_DESTACADO } from '../../../core/api.modelos';
import { CarritoService } from '../../../core/carrito.service';
import { FlyService } from '../../../core/vuelo.service';
import { TiendaService } from '../../../core/tienda.service';
import { ToastService } from '../../../core/avisos.service';

const limitar = (n: number) => Math.max(-1, Math.min(1, n));

@Component({
  selector: 'app-hero',
  imports: [RouterLink],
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
  private frasco = viewChild<ElementRef<HTMLImageElement>>('frasco');

  readonly paneles = input.required<BannerPanel[]>();
  readonly idx = signal(0);
  readonly actual = computed(() => [...this.paneles()].sort((a, b) => a.orden - b.orden)[this.idx()] ?? this.paneles()[0]);
  /** El título ocupa casi todo el ancho sin importar su largo */
  readonly tamano = computed(() => Math.min(19, 160 / Math.max(6, (this.actual()?.titulo ?? '').length)));
  readonly px = signal(0);
  readonly py = signal(0);
  readonly pedirPermiso = signal(false);
  readonly enviando = signal(false);
  readonly destacado = ML_DESTACADO;
  private timer?: ReturnType<typeof setInterval>;

  ngOnInit() {
    this.programar();
    this.destroyRef.onDestroy(() => clearInterval(this.timer));
    if (typeof DeviceOrientationEvent === 'undefined') return;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const req = (DeviceOrientationEvent as any).requestPermission;
    if (typeof req === 'function') this.pedirPermiso.set(true); // iPhone
    else this.escucharInclinacion();
  }

  private programar() {
    clearInterval(this.timer);
    if (this.paneles().length > 1) this.timer = setInterval(() => this.idx.update(i => (i + 1) % this.paneles().length), 8000);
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
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (DeviceOrientationEvent as any).requestPermission()
      .then((r: string) => { if (r === 'granted') this.escucharInclinacion(); })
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

  agregar(productoId: number) {
    this.enviando.set(true);
    this.carrito.agregarProducto(productoId, ML_DESTACADO).subscribe({
      next: () => { this.enviando.set(false); this.fly.volar(this.frasco()?.nativeElement).then(() => this.carrito.abierto.set(true)); },
      error: (e: Error) => { this.enviando.set(false); this.toast.show(e.message, 'err'); },
    });
  }
}
