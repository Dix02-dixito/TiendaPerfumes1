import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, ParamMap, Router, RouterLink } from '@angular/router';
import {
  EMPTY,
  Subject,
  catchError,
  debounceTime,
  expand,
  forkJoin,
  map,
  of,
  reduce,
  shareReplay,
  startWith,
  switchMap,
  tap,
} from 'rxjs';
import { TiendaService } from '../../core/tienda.service';
import { FiltrosCatalogo, Pagina, Perfume } from '../../core/api.modelos';
import { ProductCard } from '../../compartido/tarjeta-perfume/tarjeta-perfume';

const porPagina = 12;
const normalizar = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
const lista = (params: ParamMap, key: string) => params.getAll(key).filter(Boolean);
function leer(params: ParamMap) {
  const g = params.get('g');
  const seccion: NonNullable<FiltrosCatalogo['seccion']> =
    g === 'Hombre' || g === 'Mujer' ? g : 'Todo';
  return {
    g: seccion,
    q: params.get('q') || '',
    marca: lista(params, 'marca'),
    cat: lista(params, params.has('cat') ? 'cat' : 'estilo'),
    oferta: ['true', '1'].includes(params.get('oferta') || ''),
    stock: ['true', '1'].includes(params.get('stock') || ''),
    orden: params.get('orden') || 'featured',
    p: Math.max(1, Math.floor(Number(params.get('p')) || 1)),
  };
}

@Component({
  selector: 'app-catalog',
  imports: [ProductCard, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './catalogo.html',
  styleUrl: './catalogo.scss',
})
export class Catalog {
  private tienda = inject(TiendaService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private tabs = viewChild.required<ElementRef>('tabs');
  private retry = new Subject<void>();
  private buscar = new Subject<string | null>();
  private novedades = this.tienda.inicio().pipe(shareReplay({ bufferSize: 1, refCount: true }));
  private conjunto?: { clave: string; items: Perfume[] };
  readonly familias = ['Verano', 'Invierno', 'Dulce', 'Amaderado'];
  readonly secciones = ['Todo', 'Hombre', 'Mujer'];
  readonly ordenes = [
    ['featured', 'Recomendados'],
    ['price-up', 'Precio: menor a mayor'],
    ['price-down', 'Precio: mayor a menor'],
    ['name', 'Nombre A-Z'],
    ['nuevos', 'Nuevos primero'],
    ['descuento', 'Mayor descuento'],
  ];
  readonly filtros = toSignal(this.route.queryParamMap.pipe(map(leer)), { requireSync: true });
  readonly abierto = signal(false);
  readonly marcas = signal<string[]>([]);
  readonly datos = signal<Pagina<Perfume> | null>(null);
  readonly error = signal(false);
  readonly paginas = computed(() =>
    Array.from({ length: this.datos()?.paginas || 0 }, (_, i) => i + 1),
  );

  constructor() {
    this.buscar.pipe(debounceTime(280), takeUntilDestroyed()).subscribe((q) => {
      if (q !== null && q.trim() !== this.filtros().q) this.cambiar('q', q.trim(), true);
    });
    this.route.queryParamMap
      .pipe(
        switchMap((params) =>
          this.retry.pipe(
            startWith(null),
            map(() => leer(params)),
          ),
        ),
        tap(() => {
          this.datos.set(null);
          this.error.set(false);
        }),
        switchMap((f) =>
          forkJoin({
            marcas: this.tienda.marcas(),
            novedades: this.novedades.pipe(catchError(() => of(null))),
          }).pipe(
            tap(({ marcas }) => this.marcas.set(marcas.map((m) => m.nombre))),
            switchMap(({ novedades }) =>
              this.consultar(f, novedades?.novedades.map((n) => n.producto.id) ?? []),
            ),
            catchError(() => {
              this.error.set(true);
              return EMPTY;
            }),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((data) => {
        if (this.filtros().p > Math.max(1, data.paginas))
          this.cambiar('p', Math.max(1, data.paginas), true);
        else this.datos.set(data);
      });
  }

  // Java filtra una marca y un estilo. Para combinar varias selecciones,
  // buscar en notas o aplicar filtros locales, se pagina después de combinar.
  private todas(f: FiltrosCatalogo) {
    return this.tienda.productos(f).pipe(
      expand((r) =>
        r.pagina < r.paginas ? this.tienda.productos({ ...f, pagina: r.pagina + 1 }) : EMPTY,
      ),
      reduce((items, r) => {
        items.push(...r.items);
        return items;
      }, [] as Perfume[]),
    );
  }
  private consultar(f: ReturnType<typeof leer>, nuevos: number[]) {
    const base: FiltrosCatalogo = {
      seccion: f.g,
      marca: f.marca.length === 1 ? f.marca[0] : undefined,
      estilo: f.cat.length === 1 ? f.cat[0] : undefined,
      orden: ['name', 'price-up', 'price-down'].includes(f.orden) ? f.orden : 'featured',
    };
    if (
      !f.q &&
      !f.oferta &&
      !f.stock &&
      f.marca.length <= 1 &&
      f.cat.length <= 1 &&
      !['nuevos', 'descuento'].includes(f.orden)
    ) {
      return this.tienda.productos({ ...base, pagina: f.p });
    }
    const estilos = f.cat.length > 1 ? f.cat : [base.estilo];
    const clave = JSON.stringify([base, estilos]);
    const perfumes =
      this.conjunto?.clave === clave
        ? of(this.conjunto.items)
        : forkJoin(estilos.map((estilo) => this.todas({ ...base, estilo }))).pipe(
            map((grupos) => Array.from(new Map(grupos.flat().map((p) => [p.id, p])).values())),
            tap((items) => (this.conjunto = { clave, items })),
          );
    return perfumes.pipe(
      map((perfumes) => {
        const q = normalizar(f.q);
        const items = perfumes.filter(
          (p) =>
            (!f.stock || p.conStock) &&
            (!f.oferta || p.descuento > 0) &&
            (f.marca.length < 2 || f.marca.includes(p.marca.nombre)) &&
            (!q || normalizar([p.nombre, p.marca.nombre, p.notas].join(' ')).includes(q)),
        );
        const precio = (p: Perfume) => p.presentaciones.find((t) => t.ml === 3)?.precioFinal ?? 0;
        const rango = (id: number) => (nuevos.includes(id) ? nuevos.indexOf(id) : nuevos.length);
        switch (f.orden) {
          case 'nuevos':
            items.sort((a, b) => rango(a.id) - rango(b.id));
            break;
          case 'descuento':
            items.sort((a, b) => b.descuento - a.descuento);
            break;
          case 'price-up':
            items.sort((a, b) => precio(a) - precio(b));
            break;
          case 'price-down':
            items.sort((a, b) => precio(b) - precio(a));
            break;
          case 'name':
            items.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
            break;
        }
        return {
          items: items.slice((f.p - 1) * porPagina, f.p * porPagina),
          total: items.length,
          paginas: Math.ceil(items.length / porPagina),
          pagina: f.p,
        };
      }),
    );
  }
  escribir(q: string) {
    this.buscar.next(q);
  }
  cambiar(campo: string, valor: unknown, reemplazar = false) {
    const f = { ...this.filtros(), p: 1, [campo]: valor };
    void this.router.navigate([], {
      relativeTo: this.route,
      scroll: 'manual',
      replaceUrl: reemplazar,
      queryParams: {
        ...f,
        g: f.g === 'Todo' ? null : f.g,
        q: f.q || null,
        stock: f.stock ? 1 : null,
        oferta: f.oferta ? 1 : null,
        orden: f.orden === 'featured' ? null : f.orden,
        p: f.p === 1 ? null : f.p,
      },
    });
  }
  alternar(campo: 'cat' | 'marca', valor: string) {
    const seleccion = this.filtros()[campo];
    this.cambiar(
      campo,
      seleccion.includes(valor) ? seleccion.filter((v) => v !== valor) : [...seleccion, valor],
    );
  }
  limpiar() {
    this.buscar.next(null);
    this.abierto.set(false);
    void this.router.navigate(['/catalogo']);
  }
  reintentar() {
    this.retry.next();
  }
  pagina(p: number) {
    this.cambiar('p', p);
    this.tabs().nativeElement.scrollIntoView({ block: 'start' });
  }
}
