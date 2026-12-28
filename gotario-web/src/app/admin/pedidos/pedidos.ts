import { Component, ChangeDetectionStrategy } from '@angular/core';
import { AdminPage } from '../pagina';
import { PageState } from '../estado/estado';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { MoneyPipe } from '../../compartido/soles.pipe';
import { Sale } from '../admin.modelos';
import { displayDate, today } from '../pagina';
@Component({
  selector: 'admin-pedidos',
  standalone: true,
  imports: [PageState, RouterLink, FormsModule, MoneyPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pedidos.html',
  styleUrl: './pedidos.scss',
})
export class Orders extends AdminPage {
  orders: Sale[] = [];
  from = '';
  to = '';
  query = '';
  page = 1;
  max = today();
  date = displayDate;
  ngOnInit() {
    this.load();
  }
  load() {
    this.read(this.api.orders(), (rows) => {
      this.orders = rows.slice().sort((a, b) => b.id - a.id);
      this.page = 1;
    });
  }
  // Java entrega los pedidos completos. También filtramos teléfono y fechas en esta lista.
  get results() {
    const q = this.query.toLocaleLowerCase('es-PE').trim().replace(/^#/, '');
    return this.orders.filter(
      (r) =>
        (!q ||
          String(r.id).includes(q) ||
          r.nombreCliente.toLocaleLowerCase('es-PE').includes(q) ||
          r.telefono?.includes(q)) &&
        (!this.from || r.fechaPedido.slice(0, 10) >= this.from) &&
        (!this.to || r.fechaPedido.slice(0, 10) <= this.to),
    );
  }
  units(order: Sale) {
    return order.detalles.reduce((sum, line) => sum + line.cantidad, 0);
  }
  reset() {
    this.from = this.to = this.query = '';
    this.page = 1;
  }
}
