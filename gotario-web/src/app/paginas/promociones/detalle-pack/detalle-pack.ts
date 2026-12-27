import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  linkedSignal,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { ML_DESTACADO, presentacion } from '../../../core/api.modelos';
import { TiendaService } from '../../../core/tienda.service';
import { MoneyPipe } from '../../../compartido/soles.pipe';
import { AutoCrop } from '../../../compartido/recorte-auto';
import { Icon } from '../../../compartido/icono/icono';
import { Purchase, inicialPack, variantes, descuento } from '../../../compartido/compra';
import { ficha, stockDisponible } from '../../../compartido/ficha';
import { PackCard } from '../../../compartido/tarjeta-pack/tarjeta-pack';

@Component({
  selector: 'app-pack-detail',
  imports: [RouterLink, MoneyPipe, AutoCrop, Icon, PackCard],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './detalle-pack.html',
  styleUrl: './detalle-pack.scss',
})
export class PackDetail {
  readonly tienda = inject(TiendaService);
  readonly consulta = ficha((id) => this.tienda.pack(id));
  readonly compra = new Purchase();
  readonly destacado = ML_DESTACADO;
  private disponible = stockDisponible();
  private imagen = viewChild<ElementRef<HTMLImageElement>>('foto');
  readonly pack = computed(() => this.consulta.datos()?.pack);
  readonly opciones = computed(() => {
    const p = this.pack();
    return p ? variantes(p) : [];
  });
  readonly ml = linkedSignal(() => {
    const p = this.pack();
    return p ? inicialPack(p) : ML_DESTACADO;
  });
  readonly variante = computed(() => this.opciones().find((v) => v.ml === this.ml()));
  readonly porcentaje = computed(() => descuento(this.variante()));
  readonly componentes = computed(() => {
    const datos = this.consulta.datos();
    return (
      datos?.pack.detalles.map((d) => {
        const p = d.producto;
        const ml = this.ml() ?? d.ml;
        const v = presentacion(p, ml);
        return {
          p,
          ml,
          v,
          cantidad: d.cantidad,
          src: this.tienda.imagen(p.imagenId ?? datos.fotos[p.id]?.inicial?.id),
          disponibles: Math.floor(this.disponible(p.id, ml, v?.stock ?? 0) / d.cantidad),
        };
      }) ?? []
    );
  });
  readonly maximo = computed(() =>
    Math.min(99, this.variante()?.stock ?? 0, ...this.componentes().map((c) => c.disponibles)),
  );
  readonly cantidad = linkedSignal(() => {
    this.ml();
    this.maximo();
    this.pack();
    return 1;
  });
  readonly indice = linkedSignal(() => {
    this.pack();
    return 0;
  });
  readonly activa = computed(() => this.componentes()[this.indice()]);
  readonly ciclo = signal(0);
  seleccionar(i: number) {
    const n = this.componentes().length;
    if (!n) return;
    this.indice.set((i + n) % n);
    this.ciclo.update((c) => c + 1);
  }
  enviar(ahora: boolean) {
    const p = this.pack();
    if (!p || this.cantidad() > this.maximo()) return;
    this.compra.send('pack', p.id, this.ml(), this.cantidad(), this.imagen()?.nativeElement, ahora);
  }
}
