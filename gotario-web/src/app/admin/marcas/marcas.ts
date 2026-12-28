import { Component, ChangeDetectionStrategy } from '@angular/core';
import { AdminPage } from '../pagina';
import { PageState } from '../estado/estado';
import { FormsModule } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { MarcaDto } from '../../core/api.modelos';
@Component({
  selector: 'admin-marcas',
  standalone: true,
  imports: [PageState, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './marcas.html',
  styleUrl: './marcas.scss',
})
export class Brands extends AdminPage {
  rows: MarcaDto[] = [];
  counts = new Map<number, number>();
  editing?: number;
  name = '';
  newName = '';
  invalid?: number;
  ngOnInit() {
    this.load();
  }
  load() {
    this.read(forkJoin([this.api.brands(), this.api.products()]), ([rows, products]) => {
      this.rows = rows;
      this.counts.clear();
      this.editing = undefined;
      this.newName = '';
      for (const { producto: p } of products)
        if (p.marca) this.counts.set(p.marca.id, (this.counts.get(p.marca.id) ?? 0) + 1);
    });
  }
  save(id?: number) {
    const name = (id ? this.name : this.newName).trim();
    this.invalid = id ?? 0;
    if (!name) return this.fail('Escribe una marca.');
    if (
      this.rows.some(
        (r) =>
          r.id !== id && r.nombre.localeCompare(name, 'es-PE', { sensitivity: 'accent' }) === 0,
      )
    )
      return this.fail('Ya existe una marca con ese nombre.');
    this.write(this.api.saveBrand(name, id), id ? 'Marca actualizada' : 'Marca agregada', () => {
      this.store.invalidarMarcas();
      this.load();
    });
  }
}
