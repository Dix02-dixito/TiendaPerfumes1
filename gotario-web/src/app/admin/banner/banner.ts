import { BannerData, Campaign } from '../admin.modelos';
import { Component, ChangeDetectionStrategy } from '@angular/core';
import { AdminPage } from '../pagina';
import { PageState } from '../estado/estado';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
@Component({
  selector: 'admin-banner',
  standalone: true,
  imports: [PageState, FormsModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './banner.html',
  styleUrl: './banner.scss',
})
export class Banner extends AdminPage {
  data!: BannerData;
  ngOnInit() {
    this.load();
  }
  load() {
    this.read(this.api.banner(), (d) => {
      this.data = d;
      this.sort();
    });
  }
  sort() {
    this.data.banner.paneles.sort((a, b) => a.orden - b.orden);
  }
  toggle(p: Campaign) {
    const b = this.data.banner,
      active = p.orden <= b.cantidad;
    if (active && b.cantidad === 1) return;
    const target = active ? b.cantidad : b.cantidad + 1;
    const swap = b.paneles.find((x) => x.orden === target)!;
    swap.orden = p.orden;
    p.orden = target;
    b.cantidad += active ? -1 : 1;
    this.sort();
    this.dirty.set(true);
  }
  pick(e: Event, p: Campaign, mobile = false) {
    const [f] = this.files(e);
    if (!f) return;
    if (mobile) {
      p.imagenMovil = f;
      p.quitarMovil = false;
    } else p.imagen = f;
  }
  async remove(p: Campaign) {
    if (await this.modal.ask('¿Quitar la imagen para celular?', 'Quitar')) {
      p.imagenMovil = undefined;
      p.quitarMovil = true;
      this.dirty.set(true);
    }
  }
  issue(p: Campaign) {
    if (p.orden > this.data.banner.cantidad) return '';
    if (!this.data.productos.some((x) => x.id === p.productoId && x.activo))
      return 'Elige un perfume activo.';
    if (!p.descripcion?.trim()) return 'Describe la imagen principal.';
    if (!p.imagenId && !p.imagen) return 'Sube una imagen principal.';
    return '';
  }
  save() {
    const b = this.data.banner;
    const invalid = b.paneles.find((p) => this.issue(p));
    if (invalid) return this.fail('Campaña ' + invalid.orden + ' · ' + this.issue(invalid));
    this.write(this.api.saveBanner(b), 'Campañas guardadas');
  }
}
