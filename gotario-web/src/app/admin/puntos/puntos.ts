import { Component, ChangeDetectionStrategy } from '@angular/core';
import { AdminPage } from '../pagina';
import { PageState } from '../estado/estado';
import { FormsModule } from '@angular/forms';
import { ElementRef, viewChild } from '@angular/core';
import { Point, PointInput } from '../admin.modelos';
@Component({
  selector: 'admin-puntos',
  standalone: true,
  imports: [PageState, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './puntos.html',
  styleUrl: './puntos.scss',
})
export class Points extends AdminPage {
  points: Point[] = [];
  id?: number;
  item!: PointInput;
  parts = ['', '', '', ''];
  labels = ['Dirección', 'Distrito', 'Horario', 'Referencia'];
  sent = false;
  dialog = viewChild.required<ElementRef<HTMLDialogElement>>('modal');
  ngOnInit() {
    this.load();
  }
  load() {
    this.read(this.api.points(), (rows) => (this.points = rows));
  }
  get active() {
    return this.points.some((p) => p.activo);
  }
  // La API guarda una sola referencia. El texto libre anterior se conserva íntegro.
  parse(text: string) {
    const parts = ['', '', '', ''];
    const tokens = text.split(' · ');
    if (!tokens.every((t) => this.labels.some((l) => t.startsWith(l + ': ')))) {
      parts[3] = text;
      return parts;
    }
    for (const t of tokens) {
      const i = this.labels.findIndex((l) => t.startsWith(l + ': '));
      parts[i] = t.slice(this.labels[i].length + 2);
    }
    return parts;
  }
  get reference() {
    if (this.parts.slice(0, 3).every((t) => !t.trim())) return this.parts[3].trim();
    return this.parts
      .map((v, i) => (v.trim() ? this.labels[i] + ': ' + v.trim() : ''))
      .filter(Boolean)
      .join(' · ');
  }
  open(p?: Point) {
    this.error.set('');
    this.sent = false;
    this.id = p?.id;
    this.item = p
      ? { ...p }
      : {
          nombre: '',
          referencia: '',
          activo: true,
          version: null,
          orden: Math.max(0, ...this.points.map((x) => x.orden)) + 1,
        };
    this.parts = this.parse(this.item.referencia);
    this.dialog().nativeElement.showModal();
  }
  save() {
    this.sent = true;
    if (
      !this.item.nombre.trim() ||
      this.reference.length > 140 ||
      !Number.isInteger(this.item.orden) ||
      this.item.orden < 1
    )
      return;
    this.write(
      this.api.savePoint({ ...this.item, referencia: this.reference }, this.id),
      'Punto guardado',
      () => {
        this.dialog().nativeElement.close();
        this.load();
      },
    );
  }
  async toggle(p: Point, box: HTMLInputElement) {
    box.checked = p.activo;
    if (
      p.activo &&
      !(await this.modal.ask(
        '¿Pausar ' +
          p.nombre +
          '?' +
          (this.points.filter((x) => x.activo).length === 1
            ? ' Contra entrega se ocultará en la tienda.'
            : ''),
        'Pausar punto',
      ))
    )
      return;
    this.write(
      this.api.savePoint({ ...p, activo: !p.activo }, p.id),
      p.activo ? 'Punto pausado' : 'Punto activado',
    );
  }
}
