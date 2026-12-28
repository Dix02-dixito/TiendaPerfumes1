import { Component, ChangeDetectionStrategy } from '@angular/core';
import { AdminPage } from '../../pagina';
import { PageState } from '../../estado/estado';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MoneyPipe } from '../../../compartido/soles.pipe';
import { AutoCrop } from '../../../compartido/recorte-auto';
import { forkJoin, of } from 'rxjs';
import { PackInput } from '../../admin.modelos';
import { Perfume, presentacion } from '../../../core/api.modelos';
import { ProductSearch } from '../../buscar-perfume/buscar-perfume';
import { cents } from '../../pagina';
@Component({
  selector: 'admin-formulario-promocion',
  standalone: true,
  imports: [PageState, FormsModule, RouterLink, MoneyPipe, AutoCrop, ProductSearch],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './formulario.html',
  styleUrl: './formulario.scss',
})
export class PromotionForm extends AdminPage {
  id?: number;
  products: Perfume[] = [];
  submitted = false;
  legacy = false;
  model: PackInput = {
    nombre: '',
    etiqueta: '',
    descripcion: '',
    descuento: 0,
    mlPredeterminado: this.best,
    tamanos: [...this.sizes],
    productoIds: [0, 0, 0],
    ml: [5, 5, 5],
    cantidades: [1, 1, 1],
  };
  ngOnInit() {
    this.load();
  }
  load() {
    const key = this.route.snapshot.paramMap.get('id');
    this.id = key === 'nuevo' ? undefined : Number(key);
    this.read(
      forkJoin([
        this.api.products(),
        this.id === undefined ? of(null) : this.api.pack(this.id),
        this.store.cargarConfig(),
      ]),
      ([rows, edit]) => {
        this.products = rows.filter((r) => r.activo).map((r) => r.producto);
        if (!edit) return;
        const p = edit.pack;
        this.legacy = p.mlPredeterminado == null;
        this.model = {
          nombre: p.nombre,
          etiqueta: p.etiqueta ?? '',
          descripcion: p.descripcion ?? '',
          descuento: p.descuento,
          mlPredeterminado: p.mlPredeterminado,
          tamanos: p.tamanos,
          productoIds: p.detalles.map((d) => d.producto.id),
          cantidades: p.detalles.map((d) => d.cantidad),
          ml: p.detalles.map((d) => d.ml),
          version: edit.version,
        };
      },
    );
  }
  choices(i: number) {
    return this.products.filter(
      (p) => !this.model.productoIds.some((id, j) => i !== j && id === p.id),
    );
  }
  find(id: number) {
    return this.products.find((p) => p.id === id);
  }
  choose(i: number, id: number) {
    this.model.productoIds[i] = id;
    this.dirty.set(true);
  }
  toggle(ml: number) {
    const m = this.model;
    m.tamanos = m.tamanos.includes(ml) ? m.tamanos.filter((v) => v !== ml) : [...m.tamanos, ml];
    if (
      (m.mlPredeterminado != null && !m.tamanos.includes(m.mlPredeterminado)) ||
      (!this.legacy && m.mlPredeterminado == null)
    )
      m.mlPredeterminado = m.tamanos.includes(this.best) ? this.best : (m.tamanos[0] ?? null);
  }
  get ready() {
    const ids = this.model.productoIds;
    return ids.length === 3 && new Set(ids).size === 3 && ids.every((id) => this.find(id));
  }
  // Solo vista previa. Java redondea cada precio unitario antes de multiplicar por cantidad.
  variants() {
    const m = this.model;
    const sizes: (number | null)[] = this.sizes.filter((s) => m.tamanos.includes(s));
    if (this.legacy && m.mlPredeterminado === null) sizes.unshift(null);
    return sizes.map((ml) => {
      let stock = Infinity,
        base = 0,
        total = 0;
      m.productoIds.forEach((id, i) => {
        const p = this.find(id)!;
        const v = presentacion(p, ml ?? m.ml[i]);
        const qty = m.cantidades[i];
        stock = Math.min(stock, Math.floor((v?.stock ?? 0) / qty));
        const price = cents(v?.precio ?? 0);
        const discount = m.descuento ?? Math.max(this.store.config().descuentoPack, p.descuento);
        base += price * qty;
        total += Math.round((price * (100 - discount)) / 100) * qty;
      });
      return { ml, base: base / 100, total: total / 100, stock, ahorro: (base - total) / 100 };
    });
  }
  save(form: HTMLFormElement) {
    this.submitted = true;
    const m = this.model;
    if (
      !form.checkValidity() ||
      !m.nombre.trim() ||
      !m.descripcion.trim() ||
      !this.ready ||
      (!this.legacy && !m.tamanos.length)
    )
      return this.fail('Revisa el nombre, la descripción, los tres perfumes y los tamaños.');
    this.write(
      this.api.savePack(
        {
          ...m,
          ml: m.mlPredeterminado == null ? m.ml : m.productoIds.map(() => m.mlPredeterminado!),
        },
        this.id,
      ),
      'Promoción guardada',
      () => void this.router.navigateByUrl('/admin/promociones'),
    );
  }
}
