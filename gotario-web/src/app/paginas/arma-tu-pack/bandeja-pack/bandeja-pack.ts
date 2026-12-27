import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterRenderEffect,
  computed,
  inject,
  input,
  output,
  viewChildren,
} from '@angular/core';
import { Perfume, ResumenPack } from '../../../core/api.modelos';
import { TiendaService } from '../../../core/tienda.service';
import { AutoCrop } from '../../../compartido/recorte-auto';

@Component({
  selector: 'app-pack-tray',
  imports: [AutoCrop],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './bandeja-pack.html',
  styleUrl: './bandeja-pack.scss',
})
export class PackTray {
  readonly tienda = inject(TiendaService);
  readonly resumen = input.required<ResumenPack>();
  readonly productos = input.required<Map<number, Perfume>>();
  readonly bloqueado = input.required<boolean>();
  readonly mensaje = input.required<string>();
  readonly quitar = output<number>();
  readonly cambiar = output<{ id: number; ml: number }>();
  readonly buscar = output<void>();
  readonly vacios = computed(() =>
    Array.from(
      { length: Math.max(1, this.resumen().faltantes) },
      (_, i) => this.resumen().perfumes + i + 1,
    ),
  );
  readonly fotos = viewChildren<ElementRef<HTMLImageElement>>('foto');
  private espacios = viewChildren<ElementRef<HTMLElement>>('espacio');

  constructor() {
    let anteriores = 0;
    afterRenderEffect(() => {
      const slots = this.espacios();
      if (slots.length > anteriores) {
        const nuevo = slots.at(-1)?.nativeElement;
        if (nuevo) {
          const contenedor = nuevo.parentElement!;
          if (contenedor.scrollWidth > contenedor.clientWidth) {
            contenedor.scrollTo({
              left: nuevo.offsetLeft,
              behavior: matchMedia('(prefers-reduced-motion: reduce)').matches
                ? 'instant'
                : 'smooth',
            });
          }
        }
      }
      anteriores = slots.length;
    });
  }
}
