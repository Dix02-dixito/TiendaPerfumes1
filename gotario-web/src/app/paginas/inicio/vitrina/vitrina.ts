import { AutoCrop } from '../../../compartido/recorte-auto';
import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { Router } from '@angular/router';
import { Perfume } from '../../../core/api.modelos';
import { TiendaService } from '../../../core/tienda.service';
import { MoneyPipe } from '../../../compartido/soles.pipe';

const PASO_MS = 3000; // cada cuánto avanza solo
const ANIM_MS = 900; // duración del avance

@Component({
  selector: 'app-vitrina',
  imports: [MoneyPipe, AutoCrop],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './vitrina.html',
  styleUrl: './vitrina.scss',
})
export class Vitrina implements AfterViewInit {
  readonly tienda = inject(TiendaService);
  private router = inject(Router);
  private destroyRef = inject(DestroyRef);
  private view = viewChild<ElementRef<HTMLElement>>('view');

  readonly perfumes = input.required<Perfume[]>();
  /** Solo los que tienen stock en algún tamaño */
  readonly lista = computed(() =>
    this.perfumes().filter((p) => p.presentaciones.some((x) => x.stock > 0)),
  );
  readonly n = computed(() => this.lista().length);
  /** Tres copias seguidas: el estante da la vuelta sin saltos */
  readonly pista = computed(() => [...this.lista(), ...this.lista(), ...this.lista()]);

  readonly idx = signal(0);
  readonly iw = signal(240);
  private anchoVista = signal(1200);
  readonly animar = signal(false);
  readonly moviendo = signal(false);
  readonly desplazamiento = computed(
    () => (this.anchoVista() - this.iw()) / 2 - this.idx() * this.iw(),
  );

  hover = false;
  private ocupado = false;
  private esperarHasta = 0;
  private visible = true;
  private x0: number | null = null;
  private y0 = 0;
  private reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;

  ngAfterViewInit() {
    this.idx.set(this.n());
    const v = this.view()?.nativeElement;
    if (!v) return;
    const medir = () => {
      const w = v.clientWidth,
        por = innerWidth >= 1100 ? 5 : innerWidth >= 760 ? 4 : 0;
      this.anchoVista.set(w);
      this.iw.set(por ? w / por : Math.min(260, w * 0.58));
    };
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(v);
    const io = new IntersectionObserver((es) => (this.visible = es[0].isIntersecting));
    io.observe(v);
    requestAnimationFrame(() => this.animar.set(true));

    const t = this.reducido
      ? undefined
      : setInterval(() => {
          if (!this.hover && this.visible && !document.hidden && Date.now() > this.esperarHasta)
            this.paso(1);
        }, PASO_MS);
    this.destroyRef.onDestroy(() => {
      ro.disconnect();
      io.disconnect();
      clearInterval(t);
    });
  }

  paso(d: number) {
    if (this.ocupado || !this.n()) return;
    this.ocupado = true;
    this.moviendo.set(true);
    this.idx.update((i) => i + d);
    setTimeout(
      () => {
        this.moviendo.set(false);
        const n = this.n();
        let i = this.idx();
        if (i >= 2 * n || i < n) {
          // salto invisible a la copia central, sin animación
          this.animar.set(false);
          i = i >= 2 * n ? i - n : i + n;
          this.idx.set(i);
          requestAnimationFrame(() => requestAnimationFrame(() => this.animar.set(true)));
        }
        this.ocupado = false;
      },
      this.reducido ? 0 : ANIM_MS,
    );
  }

  flecha(d: number) {
    this.esperarHasta = Date.now() + 6000;
    this.paso(d);
  }

  /** En celular, tocar uno lateral lo trae al centro; el iluminado abre su detalle */
  tocar(e: MouseEvent, k: number, p: Perfume) {
    e.preventDefault();
    if (innerWidth < 760 && k !== this.idx()) {
      this.esperarHasta = Date.now() + 6000;
      this.paso(k > this.idx() ? 1 : -1);
      return;
    }
    this.router.navigate(['/perfume', p.id]);
  }

  tIni(e: TouchEvent) {
    this.x0 = e.touches[0].clientX;
    this.y0 = e.touches[0].clientY;
    this.esperarHasta = Date.now() + 6000;
  }
  tFin(e: TouchEvent) {
    if (this.x0 == null) return;
    const dx = e.changedTouches[0].clientX - this.x0,
      dy = e.changedTouches[0].clientY - this.y0;
    this.x0 = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) this.paso(dx < 0 ? 1 : -1);
  }

  desde(p: Perfume) {
    const ok = p.presentaciones.filter((x) => x.stock > 0).sort((a, b) => a.ml - b.ml)[0];
    return ok ? { precio: ok.precioFinal, ml: ok.ml } : null;
  }
}
