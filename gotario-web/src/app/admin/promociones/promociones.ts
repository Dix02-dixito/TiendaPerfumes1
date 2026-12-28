import { Component, ChangeDetectionStrategy } from '@angular/core';
import { AdminPage } from '../pagina';
import { PageState } from '../estado/estado';
import { RouterLink } from '@angular/router';
import { AutoCrop } from '../../compartido/recorte-auto';
import { PackRow } from '../admin.modelos';
@Component({
  selector: 'admin-promociones',
  standalone: true,
  imports: [PageState, RouterLink, AutoCrop],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './promociones.html',
  styleUrl: './promociones.scss',
})
export class Promotions extends AdminPage {
  rows: PackRow[] = [];
  active = true;
  ngOnInit() {
    this.load();
  }
  load() {
    this.read(this.api.packs(), (rows) => (this.rows = rows));
  }
  get list() {
    return this.rows.filter((r) => r.activo === this.active);
  }
  async toggle(r: PackRow) {
    if (
      r.activo &&
      !(await this.modal.ask('¿Retirar ' + r.pack.nombre + ' de la tienda?', 'Retirar'))
    )
      return;
    this.write(
      this.api.status('packs', r.pack.id, r.version, !r.activo),
      r.activo ? 'Promoción retirada' : 'Promoción restaurada',
    );
  }
}
