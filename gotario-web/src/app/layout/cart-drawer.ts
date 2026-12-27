import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ACCION, CarritoService } from '../core/carrito.service';
import { CarritoItem } from '../core/api.models';
import { TiendaService } from '../core/tienda.service';
import { ToastService } from '../core/toast.service';
import { FreeShipRoad } from '../shared/free-ship-road';
import { Icon } from '../shared/icon';
import { MoneyPipe } from '../shared/money.pipe';

interface Fila { clave: string; esPack: boolean; titulo: string; sub: string; imgs: string[]; cantidad: number;
  base: number; total: number; lineaId: string; lineas: CarritoItem[]; link: unknown[]; }

@Component({
  selector: 'app-cart-drawer',
  imports: [RouterLink, Icon, MoneyPipe, FreeShipRoad],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'cerrar()' },
  template: `
    @if (carrito.abierto()) {
      <div class="scrim" (click)="cerrar()"></div>
      <aside class="drawer" role="dialog" aria-modal="true" aria-label="Tu bolsa">
        <div class="top">
          <h2>Tu bolsa <span>({{ r().cantidad }})</span></h2>
          <button class="ib" (click)="cerrar()" aria-label="Cerrar"><app-icon name="x" /></button>
        </div>

        @if (filas().length) {
          <div class="quick">
            <span>Total <b>{{ r().total | money }}</b></span>
            <button class="btn btn-ink btn-sm btn-pill" (click)="ir('/entrega')">Elegir envío</button>
          </div>
          <app-free-ship-road [porcentaje]="r().porcentaje" [falta]="r().falta" [gratis]="r().gratis" />

          <ul class="lines" [class.busy]="carrito.cargando()">
            @for (f of filas(); track f.clave) {
              <li class="line">
                <a class="ph" [class.pk]="f.esPack" [routerLink]="f.link" (click)="cerrar()">
                  @for (src of f.imgs; track $index) { <img [src]="src" alt=""> }
                </a>
                <div class="info">
                  <a class="name" [routerLink]="f.link" (click)="cerrar()">{{ f.titulo }}</a>
                  <span class="sub">{{ f.sub }}</span>
                  <div class="row">
                    @if (f.esPack) {
                      <button class="lnk" (click)="accion(f.lineaId, A.duplicar)"><app-icon name="copy" />Duplicar</button>
                    } @else {
                      <div class="qty">
                        <button (click)="accion(f.lineaId, A.restar)" aria-label="Menos"><app-icon name="minus" /></button>
                        <span>{{ f.cantidad }}</span>
                        <button (click)="accion(f.lineaId, A.sumar)" aria-label="Más"><app-icon name="plus" /></button>
                      </div>
                    }
                    <span class="price">@if (f.base > f.total) { <s>{{ f.base | money }}</s> }<b>{{ f.total | money }}</b></span>
                  </div>
                </div>
                <button class="ib rm" (click)="accion(f.lineaId, A.quitar)" [attr.aria-label]="'Quitar ' + f.titulo"><app-icon name="trash" /></button>
              </li>
            }
          </ul>

          <div class="foot">
            <div class="sum"><span>Subtotal</span><span>{{ r().subtotal | money }}</span></div>
            @if (r().ahorro) { <div class="sum save"><span>Ahorras</span><span>-{{ r().ahorro | money }}</span></div> }
            <div class="sum tot"><span>Total</span><span>{{ r().total | money }}</span></div>
            <button class="btn btn-ink btn-block btn-pill" (click)="ir('/entrega')">Elegir envío</button>
            <button class="btn btn-line btn-block btn-pill" (click)="ir('/bolsa')">Ver bolsa completa</button>
          </div>
        } @else {
          <div class="empty">
            <app-icon name="bag" class="big" />
            <h3>Tu bolsa está vacía</h3>
            <p>Elige tu aroma en 3, 5 o 10 ml.</p>
            <button class="btn btn-ink btn-pill" (click)="ir('/catalogo')">Ver catálogo</button>
          </div>
        }
      </aside>
    }`,
  styles: [`
    .scrim{position:fixed;inset:0;background:rgba(0,0,0,.35);z-index:80;animation:f .25s}
    .drawer{position:fixed;inset:0 0 0 auto;width:min(100vw,420px);background:#fff;z-index:81;display:flex;flex-direction:column;padding:0 20px;overflow-y:auto;animation:s .32s cubic-bezier(.2,.8,.2,1)}
    @keyframes f{from{opacity:0}} @keyframes s{from{transform:translateX(100%)}}
    .top{display:flex;align-items:center;justify-content:space-between;padding:18px 0 10px;position:sticky;top:0;background:#fff;z-index:1}
    h2{font-size:30px} h2 span{font:400 14px Inter,sans-serif;color:#6B6B6B}
    .ib{display:grid;place-items:center;width:38px;height:38px;border:0;background:none;cursor:pointer;color:#111}
    .quick{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 14px;background:#F4F4F2;border-radius:12px;font-size:14px}
    .lines{list-style:none;margin:8px 0 0;padding:0;transition:opacity .2s} .lines.busy{opacity:.55;pointer-events:none}
    .line{display:flex;gap:12px;padding:14px 0;border-top:1px solid #E3E3E0;position:relative}
    .ph{width:76px;height:76px;border-radius:12px;background:#F4F4F2;display:flex;align-items:center;justify-content:center;flex:none}
    .ph img{max-height:76%;max-width:60%;object-fit:contain} .ph.pk img{max-width:30%;margin:0 -2px}
    .info{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px;padding-right:28px}
    .name{font:500 19px/1.1 'Cormorant Garamond',Georgia,serif;text-decoration:none;color:#111}
    .sub{font-size:12px;color:#6B6B6B}
    .row{display:flex;align-items:center;justify-content:space-between;margin-top:8px}
    .qty{display:flex;align-items:center;border:1px solid #E3E3E0;border-radius:999px}
    .qty button{width:30px;height:30px;border:0;background:none;display:grid;place-items:center;cursor:pointer}
    .qty app-icon{width:14px;height:14px} .qty span{min-width:20px;text-align:center;font-size:13px}
    .price{display:flex;flex-direction:column;align-items:flex-end;font-size:14px} .price s{font-size:11px;color:#6B6B6B}
    .lnk{display:inline-flex;align-items:center;gap:6px;border:0;background:none;cursor:pointer;font:500 12px Inter,sans-serif;padding:0}
    .lnk app-icon{width:14px;height:14px}
    .rm{position:absolute;top:10px;right:-8px;color:#6B6B6B}
    .foot{position:sticky;bottom:0;background:#fff;padding:14px 0 20px;margin-top:auto;border-top:1px solid #E3E3E0;display:flex;flex-direction:column;gap:8px}
    .sum{display:flex;justify-content:space-between;font-size:14px} .save{color:#8A1C2C} .tot{font-weight:600;font-size:16px;margin-bottom:6px}
    .empty{margin:auto;text-align:center;padding:40px 0} .empty .big{width:44px;height:44px;color:#BDBDBD} .empty p{color:#6B6B6B}
  `],
})
export class CartDrawer {
  readonly carrito = inject(CarritoService);
  private tienda = inject(TiendaService);
  private toast = inject(ToastService);
  private router = inject(Router);
  readonly A = ACCION;
  readonly r = this.carrito.resumen;

  readonly filas = computed<Fila[]>(() => {
    const out: Fila[] = [];
    const packs = new Map<string, Fila>();
    for (const it of this.r().items) {
      const img = this.tienda.imagen(it.imagenId);
      if (it.grupoPack) {
        let f = packs.get(it.grupoPack);
        if (!f) {
          f = { clave: it.grupoPack, esPack: true, titulo: it.nombrePack ?? 'Pack', imgs: [], cantidad: 1, base: 0, total: 0,
            sub: it.packPersonalizado ? 'Arma tu pack' : `Pack · ${it.varianteMl ?? it.ml} ml`,
            lineaId: it.lineaId, lineas: [],
            link: it.packPersonalizado ? ['/arma-tu-pack'] : ['/promociones', it.packId] };
          packs.set(it.grupoPack, f); out.push(f);
        }
        f.lineas.push(it);
        if (img && f.imgs.length < 3) f.imgs.push(img);
        f.base += it.precioBase * it.cantidad; f.total += it.subtotal;
      } else {
        out.push({ clave: it.lineaId, esPack: false, titulo: it.nombre, sub: `${it.ml} ml`, imgs: img ? [img] : [],
          cantidad: it.cantidad, base: it.precioBase * it.cantidad, total: it.subtotal, lineaId: it.lineaId,
          lineas: [it], link: ['/perfume', it.productoId] });
      }
    }
    return out;
  });

  cerrar() { this.carrito.abierto.set(false); }
  ir(path: string) { this.cerrar(); this.router.navigate([path]); }
  accion(lineaId: string, accion: string) {
    this.carrito.editar(lineaId, accion).subscribe({ error: (e: Error) => this.toast.show(e.message, 'err') });
  }
}