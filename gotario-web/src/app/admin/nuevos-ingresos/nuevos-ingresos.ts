import { Component, ChangeDetectionStrategy } from '@angular/core';
import { AdminPage } from '../pagina';
import { PageState } from '../estado/estado';
import { FormsModule } from '@angular/forms';
import { AutoCrop } from '../../compartido/recorte-auto';
import { RouterLink } from '@angular/router';
import { forkJoin, of, catchError } from 'rxjs';
import { Perfume, presentacion } from '../../core/api.modelos';
import { NewArrivals } from '../admin.modelos';
@Component({
  selector: 'admin-nuevos-ingresos',
  standalone: true,
  imports: [PageState, FormsModule, AutoCrop, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './nuevos-ingresos.html',
  styleUrl: './nuevos-ingresos.scss',
})
export class Arrivals extends AdminPage {
  retired = new Set<number>();
  hasValue = (v: number | null) => !!v;
  edit!: NewArrivals['edicion'];
  products: Perfume[] = [];
  original: number | null = null;
  cover?: File;
  remove = false;
  auto?: Perfume;
  ngOnInit() {
    this.load();
  }
  load() {
    this.read(
      forkJoin([
        this.api.arrivals(),
        this.api.products(),
        this.store.inicio().pipe(catchError(() => of(null))),
      ]),
      ([d, rows, home]) => {
        this.edit = d.edicion;
        this.retired = new Set(rows.filter((r) => !r.activo).map((r) => r.producto.id));
        this.products = rows
          .filter((r) => r.activo || this.edit.seleccion.includes(r.producto.id))
          .map((r) => r.producto);
        this.original = this.edit.seleccion[0];
        this.cover = undefined;
        this.remove = false;
        this.auto = home?.novedades?.find((n) => n.posicion === 1)?.producto;
      },
    );
  }
  get hero() {
    return (
      this.products.find((p) => p.id === this.edit.seleccion[0]) ??
      (this.edit.seleccion.every((id) => !id) ? this.auto : undefined)
    );
  }
  get src() {
    return this.preview(
      this.cover,
      (!this.remove && this.edit.seleccion[0] === this.original ? this.edit.imagenId : null) ??
        this.hero?.imagenId,
    );
  }
  get decant() {
    return this.hero && presentacion(this.hero, 10)?.imagenId;
  }
  setFirst(id: number | null) {
    const s = this.edit.seleccion;
    const i = id ? s.indexOf(id) : -1;
    if (i > 0) {
      s[i] = s[0];
      if (this.edit.favorito === i + 1) this.edit.favorito = 1;
      else if (this.edit.favorito === 1) this.edit.favorito = i + 1;
    }
    s[0] = id;
    if (!id && this.edit.favorito === 1) this.edit.favorito = 0;
    this.dirty.set(true);
  }
  toggle(id: number) {
    const s = this.edit.seleccion;
    const i = s.indexOf(id);
    if (i >= 0) {
      s[i] = null;
      if (this.edit.favorito === i + 1) this.edit.favorito = 0;
    } else s[s.indexOf(null)] = id;
    this.dirty.set(true);
  }
  move(i: number, j: number) {
    const s = this.edit.seleccion;
    [s[i], s[j]] = [s[j], s[i]];
    if (this.edit.favorito === i + 1) this.edit.favorito = j + 1;
    else if (this.edit.favorito === j + 1) this.edit.favorito = i + 1;
    this.dirty.set(true);
  }
  name(id: number) {
    return this.products.find((p) => p.id === id)?.nombre;
  }
  pick(event: Event) {
    const [file] = this.files(event);
    if (file) {
      this.cover = file;
      this.remove = false;
    }
  }
  async clear() {
    if (await this.modal.ask('¿Quitar la foto de portada?', 'Quitar')) {
      this.remove = true;
      this.cover = undefined;
      this.dirty.set(true);
    }
  }
  async save() {
    if (
      this.edit.imagenId &&
      this.original !== this.edit.seleccion[0] &&
      !this.cover &&
      !this.remove &&
      !(await this.modal.ask(
        'Al cambiar de protagonista se quitará la foto de portada anterior. ¿Continuar?',
      ))
    )
      return;
    this.write(
      this.api.saveArrivals(this.edit, this.cover, this.remove),
      'Nuevos ingresos guardados',
    );
  }
}
