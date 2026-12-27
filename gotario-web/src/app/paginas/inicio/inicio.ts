import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin, of, catchError } from 'rxjs';
import { Inicio, MarcaDto, Novedad, Perfume, presentacion } from '../../core/api.modelos';
import { TiendaService } from '../../core/tienda.service';
import { Hero } from './banner/banner';
import { BrandMarquee } from './carrusel-marcas/carrusel-marcas';
import { Vitrina } from './vitrina/vitrina';
import { ProductCard } from '../../compartido/tarjeta-perfume/tarjeta-perfume';
import { PackCard } from '../../compartido/tarjeta-pack/tarjeta-pack';
import { MoneyPipe } from '../../compartido/soles.pipe';
import { AutoCrop } from '../../compartido/recorte-auto';
import { Reveal } from '../../compartido/aparecer';

/** Familias olfativas del Inicio (fotos en public/img/familias/) */
const FAMILIAS = [
  { nombre: 'Verano', img: 'img/familias/verano.webp', color: '#DCE6E4' },
  { nombre: 'Invierno', img: 'img/familias/invierno.webp', color: '#D9D9DC' },
  { nombre: 'Dulce', img: 'img/familias/dulce.webp', color: '#EFE4D6' },
  { nombre: 'Amaderado', img: 'img/familias/amaderado.webp', color: '#DCD3C8' },
];

/** Precio más bajo entre los tamaños con stock */
const desde = (p: Perfume) => {
  const precios = p.presentaciones.filter((x) => x.stock > 0).map((x) => x.precioFinal);
  return precios.length ? Math.min(...precios) : null;
};

@Component({
  selector: 'app-home',
  imports: [
    RouterLink,
    Hero,
    BrandMarquee,
    Vitrina,
    ProductCard,
    PackCard,
    MoneyPipe,
    Reveal,
    AutoCrop,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './inicio.html',
  styleUrl: './inicio.scss',
})
export class Home implements OnInit {
  readonly tienda = inject(TiendaService);
  readonly familias = FAMILIAS;

  readonly d = signal<Inicio | null>(null);
  readonly marcas = signal<MarcaDto[]>([]);
  readonly estado = signal<'cargando' | 'listo' | 'error'>('cargando');

  private novedades = computed<Novedad[]>(() =>
    [...(this.d()?.novedades ?? [])].sort((a, b) => a.posicion - b.posicion),
  );
  readonly principal = computed(
    () => this.novedades().find((n) => n.favorito) ?? this.novedades()[0],
  );
  /** 4 tarjetas siempre: si faltan nuevos ingresos, completa con destacados */
  readonly resto = computed(() => {
    const p = this.principal();
    const nov = this.novedades()
      .filter((n) => n !== p)
      .map((n) => ({ producto: n.producto }));
    const usados = new Set([p?.producto.id, ...nov.map((x) => x.producto.id)]);
    const extra = (this.d()?.destacados ?? [])
      .filter((x) => !usados.has(x.id))
      .map((x) => ({ producto: x }));
    return [...nov, ...extra].slice(0, 4);
  });

  ngOnInit() {
    this.cargar();
  }

  cargar() {
    this.estado.set('cargando');
    forkJoin({
      inicio: this.tienda.inicio(),
      marcas: this.tienda.marcas().pipe(catchError(() => of([] as MarcaDto[]))), // sin marcas, el Inicio igual carga
    }).subscribe({
      next: (r) => {
        this.d.set(r.inicio);
        this.marcas.set(r.marcas);
        this.estado.set('listo');
      },
      error: () => this.estado.set('error'),
    });
  }

  precioDesde(p: Perfume) {
    return desde(p);
  }

  readonly decant = computed(() => {
    const p = this.principal()?.producto;
    if (!p) return;
    const id = presentacion(p, 10)?.imagenId;
    return id !== p.imagenId ? id : undefined;
  });
}
