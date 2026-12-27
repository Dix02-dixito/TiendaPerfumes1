import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  linkedSignal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { EMPTY, catchError, expand, map, of, startWith, switchMap } from 'rxjs';
import { CarritoService } from '../../core/carrito.service';
import { ML_DESTACADO, Perfume, mlInicial, presentacion } from '../../core/api.modelos';
import { TiendaService } from '../../core/tienda.service';
import { ProductCard } from '../../compartido/tarjeta-perfume/tarjeta-perfume';
import { MoneyPipe } from '../../compartido/soles.pipe';
import { AutoCrop } from '../../compartido/recorte-auto';
import { Icon } from '../../compartido/icono/icono';
import { Purchase } from '../../compartido/compra';
import { ficha, stockDisponible } from '../../compartido/ficha';

function separar(texto = '') {
  const etiquetas = [
    ...texto.matchAll(/(?:^|[\n;|·,./]|\s)(?:notas? de )?(salida|coraz[oó]n|fondo)\s*[:\-]\s*/gi),
  ];
  return etiquetas.map((e, i) => ({
    titulo: /coraz/i.test(e[1]) ? 'Corazón' : /salida/i.test(e[1]) ? 'Salida' : 'Fondo',
    texto: texto
      .slice(e.index! + e[0].length, etiquetas[i + 1]?.index)
      .trim()
      .replace(/[|;·,]+$/, ''),
  }));
}

@Component({
  selector: 'app-perfume-detail',
  imports: [RouterLink, MoneyPipe, AutoCrop, ProductCard, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './perfume.html',
  styleUrl: './perfume.scss',
})
export class PerfumeDetail {
  readonly tienda = inject(TiendaService);
  readonly consulta = ficha((id) => this.tienda.producto(id));
  readonly compra = new Purchase();
  readonly destacado = ML_DESTACADO;
  private foto = viewChild<ElementRef<HTMLImageElement>>('foto');
  private disponible = stockDisponible();
  readonly producto = computed(() => this.consulta.datos()?.producto);
  readonly opciones = computed(() =>
    [...(this.producto()?.presentaciones ?? [])].sort((a, b) => a.ml - b.ml),
  );
  readonly ml = linkedSignal(() => {
    const p = this.producto();
    return p ? mlInicial(p) : ML_DESTACADO;
  });
  readonly actual = computed(() => this.opciones().find((v) => v.ml === this.ml()));
  readonly maximo = computed(() => {
    const p = this.producto(),
      v = this.actual();
    return p && v ? this.disponible(p.id, v.ml, v.stock) : 0;
  });
  readonly cantidad = linkedSignal(() => {
    this.ml();
    this.maximo();
    this.producto();
    return 1;
  });
  readonly notas = computed(() => separar(this.producto()?.notas ?? ''));
  readonly fotos = computed(() => {
    const d = this.consulta.datos();
    if (!d) return [];
    const p = d.producto;
    const portada = p.imagenId ?? d.fotos.inicial?.id;
    const tamano = presentacion(p, this.ml())?.imagenId ?? d.fotos.tamanos?.[this.ml()]?.id;
    const lista: { id: number; alt: string; decant: boolean }[] = [];
    if (portada) lista.push({ id: portada, alt: p.nombre, decant: false });
    if (
      tamano &&
      tamano !== portada &&
      (this.actual()?.imagenId || tamano !== d.fotos.inicial?.id)
    ) {
      lista.push({ id: tamano, alt: 'Decant de ' + this.ml() + ' ml', decant: true });
    }
    const porMl = new Set(p.presentaciones.map((v) => v.imagenId));
    for (const f of d.fotos.fotos) {
      if (!porMl.has(f.id) && !lista.some((x) => x.id === f.id))
        lista.push({ id: f.id, alt: f.descripcion || p.nombre, decant: false });
    }
    return lista;
  });
  readonly indice = linkedSignal(() => {
    this.fotos();
    return 0;
  });
  private carrito = inject(CarritoService);
  // Java prioriza las notas en común. Si faltan tarjetas, completa con el mismo público.
  readonly sugerencias = toSignal(
    toObservable(this.consulta.datos).pipe(
      switchMap((d) => {
        if (!d) return of([]);
        const p = d.producto;
        const excluidos = new Set(this.carrito.resumen().items.map((i) => i.productoId));
        excluidos.add(p.id);
        const elegidos: Perfume[] = [];
        const incluir = (items: Perfume[]) => {
          for (const s of items) {
            if (elegidos.length === 4) break;
            if (!s.conStock || excluidos.has(s.id)) continue;
            if (p.publico !== 'Unisex' && s.publico !== 'Unisex' && s.publico !== p.publico)
              continue;
            elegidos.push(s);
            excluidos.add(s.id);
          }
          return [...elegidos];
        };
        const inicial = incluir(d.sugerencias);
        if (inicial.length === 4) return of(inicial);
        const seccion = p.publico === 'Unisex' ? 'Todo' : p.publico;
        return this.tienda.productos({ seccion }).pipe(
          expand((r) =>
            elegidos.length < 4 && r.pagina < r.paginas
              ? this.tienda.productos({ seccion, pagina: r.pagina + 1 })
              : EMPTY,
          ),
          map((r) => incluir(r.items)),
          startWith(inicial),
          catchError(() => EMPTY),
        );
      }),
    ),
    { initialValue: [] as Perfume[] },
  );
  constructor() {
    if (!this.tienda.nuevos().size) this.tienda.inicio().subscribe({ error: () => {} });
  }
  elegir(ml: number) {
    this.ml.set(ml);
    this.indice.set(this.fotos()[1]?.decant ? 1 : 0);
  }
  enviar(ahora: boolean) {
    const p = this.producto();
    if (!p || this.cantidad() > this.maximo()) return;
    this.compra.send(
      'perfume',
      p.id,
      this.ml(),
      this.cantidad(),
      this.foto()?.nativeElement,
      ahora,
    );
  }
}
