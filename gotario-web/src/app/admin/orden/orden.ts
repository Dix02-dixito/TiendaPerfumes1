import { adminError } from '../pagina';
import { Component, ChangeDetectionStrategy } from '@angular/core';
import { AdminPage } from '../pagina';
import { PageState } from '../estado/estado';
import { AutoCrop } from '../../compartido/recorte-auto';
import { RouterLink } from '@angular/router';
import { CdkDropList, CdkDrag, CdkDragHandle, moveItemInArray } from '@angular/cdk/drag-drop';
import { firstValueFrom } from 'rxjs';
import { ProductRow, Slots, Showcase } from '../admin.modelos';
@Component({
  selector: 'admin-orden',
  standalone: true,
  imports: [PageState, CdkDropList, CdkDrag, CdkDragHandle, AutoCrop, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './orden.html',
  styleUrl: './orden.scss',
})
export class OrderDisplay extends AdminPage {
  rows: ProductRow[] = [];
  initial!: Showcase;
  slots: Slots = [];
  ngOnInit() {
    this.load();
  }
  load() {
    this.read(this.api.showcase(), (s) => {
      this.initial = s;
      this.rows = s.productos.slice();
      this.slots = s.destacados.slice();
    });
  }
  selected() {
    return this.rows.filter((r) => this.slots.includes(r.producto.id) && r.producto.conStock)
      .length;
  }
  reordered() {
    return this.rows.some((r, i) => r !== this.initial.productos[i]);
  }
  changed() {
    this.dirty.set(
      this.reordered() || this.slots.some((id, i) => id !== this.initial.destacados[i]),
    );
  }
  move(from: number, to: number) {
    if (this.busy()) return;
    moveItemInArray(this.rows, from, to);
    this.changed();
  }
  toggle(id: number) {
    const i = this.slots.indexOf(id);
    if (i >= 0) this.slots[i] = null;
    else this.slots[this.slots.indexOf(null)] = id;
    this.changed();
  }
  async save() {
    if (this.busy() || !this.dirty()) return;
    this.busy.set(true);
    let ordered = false;
    try {
      let version = this.initial.version;
      if (this.reordered()) {
        await firstValueFrom(
          this.api.saveOrder(
            this.rows.map((r) => r.producto.id),
            version,
          ),
        );
        ordered = true;
        const fresh = await firstValueFrom(this.api.showcase());
        if (fresh.destacados.some((id, i) => id !== this.initial.destacados[i])) {
          this.fail(
            'El orden se guardó, pero los destacados cambiaron en otra sesión. Vuelve a cargar la página.',
          );
          return;
        }
        version = fresh.version;
      }
      if (this.slots.some((id, i) => id !== this.initial.destacados[i]))
        await firstValueFrom(this.api.highlights(this.slots, version));
      this.toast.show('Orden y destacados guardados');
      this.load();
    } catch (e) {
      this.fail((ordered ? 'Orden guardado. Revisa los destacados. ' : '') + adminError(e));
    } finally {
      this.busy.set(false);
    }
  }
}
