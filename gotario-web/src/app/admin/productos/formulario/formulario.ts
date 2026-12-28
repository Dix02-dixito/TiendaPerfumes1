import { adminError } from '../../pagina';
import { Component, ChangeDetectionStrategy } from '@angular/core';
import { AdminPage } from '../../pagina';
import { PageState } from '../../estado/estado';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { AutoCrop } from '../../../compartido/recorte-auto';
import { forkJoin, firstValueFrom, of } from 'rxjs';
import { MarcaDto, presentacion } from '../../../core/api.modelos';
import { ProductInput, ProductRow, Photo, Showcase, NewArrivals, Slots } from '../../admin.modelos';
function updateSlots(slots: Slots, id: number, checked: boolean) {
  const copy = slots.slice();
  copy[slots.indexOf(checked ? null : id)] = checked ? id : null;
  return copy;
}
@Component({
  selector: 'admin-formulario-perfume',
  standalone: true,
  imports: [PageState, RouterLink, FormsModule, AutoCrop],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './formulario.html',
  styleUrl: './formulario.scss',
})
export class ProductForm extends AdminPage {
  id?: number;
  row?: ProductRow;
  brands: MarcaDto[] = [];
  submitted = false;
  showcase?: Showcase;
  arrivals?: NewArrivals;
  highlight = false;
  recent = false;
  fields = ['Salida', 'Corazón', 'Fondo'];
  notes = ['', '', ''];
  free = '';
  initialNotes = '';
  model: ProductInput = {
    nombre: '',
    marcaId: null,
    publico: 'Unisex',
    ocasion: 'Día',
    notas: '',
    descuento: 0,
    presentaciones: this.sizes.map(() => ({ precio: null, stock: 0 })),
    fotos: {
      editada: true,
      fotoInicial: 'automatica',
      galeria: Array.from({ length: 6 }, (_, i) => ({ orden: i + 1, id: null, quitar: false })),
      tamanos: this.sizes.map(() => ({ origen: 'automatica' })),
    },
  };
  ngOnInit() {
    this.load();
  }
  load() {
    const key = this.route.snapshot.paramMap.get('id');
    this.id = key === 'nuevo' ? undefined : Number(key);
    this.read(
      forkJoin({
        brands: this.api.brands(),
        edit: this.id === undefined ? of(null) : this.api.product(this.id),
        showcase: this.id ? this.api.showcase() : of(null),
        news: this.id ? this.api.arrivals() : of(null),
      }),
      (r) => {
        this.brands = r.brands;
        this.submitted = false;
        if (!r.edit) return;
        this.showcase = r.showcase!;
        this.arrivals = r.news!;
        this.highlight = this.showcase.destacados.includes(this.id!);
        this.recent = this.arrivals.edicion.seleccion.includes(this.id!);
        this.row = r.edit.datos;
        const p = this.row.producto;
        this.model = {
          nombre: p.nombre,
          marcaId: p.marca?.id,
          publico: p.publico,
          ocasion: p.ocasion || 'Día',
          notas: p.notas || '',
          descuento: p.descuento,
          version: this.row.version,
          presentaciones: this.sizes.map((ml) => {
            const v = presentacion(p, ml);
            return { precio: v?.precio ?? null, stock: v?.stock ?? 0 };
          }),
          fotos: r.edit.fotos,
        };
        const text = this.model.notas;
        const tags = [...text.matchAll(/(?:^|[;|·\n]\s*)(Salida|Coraz[oó]n|Fondo)\s*:\s*/gi)];
        this.free = text.slice(0, tags[0]?.index).trim();
        this.notes = this.fields.map((k) =>
          tags
            .map((t, i) =>
              t[1][0].toUpperCase() === k[0]
                ? text.slice(t.index! + t[0].length, tags[i + 1]?.index).trim()
                : '',
            )
            .filter(Boolean)
            .join(', '),
        );
        this.initialNotes = this.combine();
      },
    );
  }
  combine() {
    return [
      this.free.trim(),
      ...this.fields.map((k, i) => (this.notes[i].trim() ? k + ': ' + this.notes[i].trim() : '')),
    ]
      .filter(Boolean)
      .join('; ');
  }
  families() {
    const t = this.combine()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    return [
      this.model.ocasion === 'Día' ? 'Verano' : 'Invierno',
      /vainilla|caramelo|miel|haba tonka|toffee/.test(t) && 'Dulce',
      /amaderado|sandalo|cedro|vetiver|pachuli/.test(t) && 'Amaderado',
      /floral|jazmin|iris|lavanda|geranio|rosa/.test(t) && 'Floral',
      /almizcle|marino|bergamota|lima|limon/.test(t) && 'Limpio',
    ]
      .filter(Boolean)
      .join(' · ');
  }
  sizePhoto(i: number) {
    const v = this.model.fotos.tamanos[i];
    if (v.archivo) return this.preview(v.archivo);
    if (v.origen === 'portada') return this.preview(this.model.foto, this.row?.producto.imagenId);
    if (v.origen.startsWith('galeria-')) {
      const slot = this.model.fotos.galeria[Number(v.origen.slice(8))];
      return this.preview(slot.archivo, slot.id);
    }
    return v.origen === 'automatica'
      ? ''
      : this.store.imagen(presentacion(this.row!.producto, this.sizes[i])?.imagenId);
  }
  pick(event: Event, i = -1) {
    const [file] = this.files(event, true);
    if (!file) return;
    if (i < 0) this.model.foto = file;
    else this.model.fotos.tamanos[i].archivo = file;
  }
  add(event: Event) {
    const files = this.files(event, true),
      slots = this.model.fotos.galeria.filter((g) => g.quitar || (!g.id && !g.archivo));
    if (files.length > slots.length) return this.fail('La galería admite hasta seis fotos.');
    files.forEach((file, i) => {
      slots[i].quitar = false;
      slots[i].archivo = file;
    });
  }
  async remove(i: number, slot?: Photo) {
    if (!(await this.modal.ask('¿Quitar la foto seleccionada?', 'Quitar foto'))) return;
    if (slot) {
      slot.archivo = null;
      slot.quitar = true;
      this.model.fotos.tamanos.forEach((v) => {
        if (v.origen === 'galeria-' + i) v.origen = 'automatica';
      });
    } else this.model.fotos.tamanos[i] = { origen: 'automatica' };
    this.dirty.set(true);
  }
  async retire() {
    if (
      this.row &&
      (await this.modal.ask(
        '¿Retirar este perfume y descartar los cambios del formulario?',
        'Retirar',
      ))
    )
      this.write(
        this.api.status('productos', this.id!, this.row.version, false),
        'Perfume retirado',
        () => this.back(),
      );
  }
  back() {
    void this.router.navigateByUrl('/admin/productos');
  }
  // Los destacados y las novedades comparten versión. Solo se escriben si el usuario los cambió.
  async save(form: HTMLFormElement) {
    if (this.busy()) return;
    this.submitted = true;
    this.validation.set('');
    const p = this.model;
    p.notas =
      this.combine() === this.initialNotes ? (this.row?.producto.notas ?? '') : this.combine();
    if (
      !form.checkValidity() ||
      !p.nombre.trim() ||
      !p.marcaId ||
      (!this.id && !p.foto) ||
      p.notas.length > 400
    ) {
      form.querySelector<HTMLElement>(':invalid')?.focus();
      return this.fail('Revisa los datos marcados y la foto del frasco.');
    }
    const id = this.id;
    const a = this.showcase,
      b = this.arrivals?.edicion;
    const changeA = a && this.highlight !== a.destacados.includes(id!);
    const changeB = b && this.recent !== b.seleccion.includes(id!);
    if (
      changeB &&
      !this.recent &&
      b.seleccion[0] === id &&
      b.imagenId &&
      !(await this.modal.ask(
        'Al retirar el protagonista se quitará su foto de portada. ¿Continuar?',
      ))
    )
      return;
    let partial = false;
    this.busy.set(true);
    this.error.set('');
    try {
      await firstValueFrom(this.api.saveProduct(p, id));
      partial = true;
      let version = b?.version;
      if (id && a && changeA) {
        await firstValueFrom(
          this.api.highlights(updateSlots(a.destacados, id, this.highlight), a.version),
        );
        if (changeB && b) {
          const fresh = await firstValueFrom(this.api.arrivals());
          if (
            JSON.stringify(fresh.edicion.seleccion) !== JSON.stringify(b.seleccion) ||
            fresh.edicion.favorito !== b.favorito ||
            fresh.edicion.imagenId !== b.imagenId ||
            fresh.edicion.textoPortada !== b.textoPortada
          )
            throw new Error('La selección cambió en otra sesión.');
          version = fresh.edicion.version;
        }
      }
      if (id && b && changeB) {
        const seleccion = updateSlots(b.seleccion, id, this.recent);
        const favorito = seleccion[b.favorito - 1] ? b.favorito : 0;
        await firstValueFrom(
          this.api.saveArrivals({ ...b, seleccion, favorito, version: version! }),
        );
      }
      this.dirty.set(false);
      this.toast.show('Perfume guardado');
      this.back();
    } catch (e) {
      if (partial) {
        this.dirty.set(false);
        this.toast.show(
          'Perfume guardado. Revisa las selecciones de Inicio. ' + adminError(e),
          'err',
        );
        this.back();
      } else this.serverError(e);
    } finally {
      this.busy.set(false);
    }
  }
}
