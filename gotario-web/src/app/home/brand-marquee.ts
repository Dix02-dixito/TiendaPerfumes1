import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MarcaDto } from '../core/api.models';

/** Estilo de letra por marca (se acerca al logo sin usar el oficial) */
const ESPACIADAS = ['chanel', 'creed', 'giorgio armani', 'prada', 'versace', 'paco rabanne', 'rabanne', 'hugo boss', 'boss'];

@Component({
  selector: 'app-brand-marquee',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (marcas().length) {
      <div class="mq" aria-label="Marcas">
        <div class="track" [style.animation-duration.s]="duracion()">
          @for (m of doble(); track $index) {
            <a [routerLink]="['/catalogo']" [queryParams]="{ marca: m.nombre }"
               [class.esp]="espaciada(m.nombre)" [attr.aria-hidden]="$index >= marcas().length">{{ m.nombre }}</a>
          }
        </div>
      </div>
    }`,
  styles: [`
    .mq{overflow:hidden;border-block:1px solid #E3E3E0;padding:22px 0;
      mask-image:linear-gradient(90deg,transparent,#000 10%,#000 90%,transparent)}
    .track{display:flex;gap:64px;width:max-content;animation:mq linear infinite}
    .mq:hover .track{animation-play-state:paused}
    a{font:500 28px/1 'Cormorant Garamond',Georgia,serif;color:#111;text-decoration:none;white-space:nowrap;opacity:.75;transition:opacity .2s}
    a:hover{opacity:1}
    a.esp{font:500 15px/1.9 Inter,sans-serif;letter-spacing:.32em;text-transform:uppercase}
    @keyframes mq{to{transform:translateX(-50%)}}
    @media(prefers-reduced-motion:reduce){.track{animation:none;flex-wrap:wrap;justify-content:center;width:auto}}
  `],
})
export class BrandMarquee {
  readonly marcas = input.required<MarcaDto[]>();
  readonly doble = computed(() => [...this.marcas(), ...this.marcas()]); // lista duplicada: el bucle no salta
  readonly duracion = computed(() => Math.max(20, this.marcas().length * 4));
  espaciada(n: string) { return ESPACIADAS.includes(n.toLowerCase()); }
}