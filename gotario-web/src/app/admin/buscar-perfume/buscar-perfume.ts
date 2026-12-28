import { Component, ChangeDetectionStrategy } from '@angular/core';
import { input, output, computed, signal } from '@angular/core';
@Component({
  selector: 'admin-buscar-perfume',
  standalone: true,
  imports: [],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './buscar-perfume.html',
  styleUrl: './buscar-perfume.scss',
})
export class ProductSearch {
  static sequence = 0;
  list = 'perfumes-' + ++ProductSearch.sequence;
  options = input.required<{ id: number; nombre: string }[]>();
  label = input('Perfume');
  selected = input.required<number>();
  pick = output<number>();
  draft = signal<string | null>(null);
  text = computed(() => this.options().find((x) => x.id === this.selected())?.nombre ?? '');
  select(value: string) {
    this.draft.set(value);
    const row = this.options().find((o) => this.describe(o) === value);
    if (row) {
      this.pick.emit(row.id);
      this.draft.set(null);
    } else if (this.selected() && value !== this.text()) this.pick.emit(0);
  }
  describe(o: { id: number; nombre: string }) {
    return o.nombre + ' · #' + o.id;
  }
  restore(input: HTMLInputElement) {
    this.draft.set(null);
    const matches = this.options().filter(
      (x) => x.nombre.toLocaleLowerCase() === input.value.trim().toLocaleLowerCase(),
    );
    if (matches.length === 1 && this.selected() !== matches[0].id) {
      this.select(this.describe(matches[0]));
      input.value = matches[0].nombre;
      return;
    }
    input.value = this.text();
  }
}
