import { Component, ChangeDetectionStrategy } from '@angular/core';
import { AdminPage } from '../pagina';
import { PageState } from '../estado/estado';
import { RouterLink } from '@angular/router';
import { MoneyPipe } from '../../compartido/soles.pipe';
import { AutoCrop } from '../../compartido/recorte-auto';
import { Subject, debounceTime, distinctUntilChanged } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ProductRow } from '../admin.modelos';
import { presentacion } from '../../core/api.modelos';
@Component({
  selector: 'admin-productos',
  standalone: true,
  imports: [PageState, RouterLink, MoneyPipe, AutoCrop],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './productos.html',
  styleUrl: './productos.scss',
})
export class Products extends AdminPage {
  rows: ProductRow[] = [];
  active = true;
  q = '';
  search = new Subject<string>();
  present = presentacion;
  constructor() {
    super();
    this.search
      .pipe(debounceTime(280), distinctUntilChanged(), takeUntilDestroyed())
      .subscribe((q) => {
        this.q = q;
        this.load();
      });
    this.load();
  }
  load() {
    this.read(this.api.products(this.q), (rows) => (this.rows = rows));
  }
  filtered(active: boolean) {
    return this.rows.filter((r) => r.activo === active);
  }
  async toggle(r: ProductRow) {
    if (
      r.activo &&
      !(await this.modal.ask('¿Retirar ' + r.producto.nombre + ' de la tienda?', 'Retirar'))
    )
      return;
    this.write(
      this.api.status('productos', r.producto.id, r.version, !r.activo),
      r.activo ? 'Perfume retirado' : 'Perfume restaurado',
    );
  }
}
