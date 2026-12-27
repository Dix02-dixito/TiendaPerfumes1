import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MarcaDto } from '../../../core/api.modelos';

/** Estilo de letra por marca (se acerca al logo sin usar el oficial) */
const ESPACIADAS = ['chanel', 'creed', 'giorgio armani', 'prada', 'versace', 'paco rabanne', 'rabanne', 'hugo boss', 'boss'];

@Component({
  selector: 'app-brand-marquee',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './carrusel-marcas.html',
  styleUrl: './carrusel-marcas.scss',
})
export class BrandMarquee {
  readonly marcas = input.required<MarcaDto[]>();
  readonly doble = computed(() => [...this.marcas(), ...this.marcas()]); // lista duplicada: el bucle no salta
  readonly duracion = computed(() => Math.max(20, this.marcas().length * 4));
  espaciada(n: string) { return ESPACIADAS.includes(n.toLowerCase()); }
}
