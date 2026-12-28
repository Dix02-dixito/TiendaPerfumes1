import { Component, ChangeDetectionStrategy } from '@angular/core';
import { AdminPage } from '../../pagina';
import { PageState } from '../../estado/estado';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { MoneyPipe } from '../../../compartido/soles.pipe';
import { signal } from '@angular/core';
import { SaleInput, SaleLine, SaleOptions } from '../../admin.modelos';
import { ProductSearch } from '../../buscar-perfume/buscar-perfume';
import { cents, displayDate } from '../../pagina';
@Component({
  selector: 'admin-registrar-venta',
  standalone: true,
  imports: [PageState, RouterLink, FormsModule, MoneyPipe, ProductSearch],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './registrar-venta.html',
  styleUrl: './registrar-venta.scss',
})
export class RegisterSale extends AdminPage {
  options!: SaleOptions;
  model!: SaleInput;
  submitted = false;
  confirming = signal(false);
  sent = signal(false);
  money = new MoneyPipe();
  date = displayDate;
  ngOnInit() {
    this.load();
  }
  load() {
    this.read(this.api.newOrder(), (options) => {
      this.options = options;
      this.model = {
        token: options.token,
        nombreCliente: '',
        telefono: '',
        fechaPedido: options.fechaPedido,
        puntoId: null,
        descuento: 0,
        lineas: [],
      };
      this.add();
      this.submitted = false;
    });
  }
  get products() {
    return this.options.productos.filter((p) => p.presentaciones.some((v) => v.stock > 0));
  }
  add() {
    this.model.lineas.push({ productoId: 0, ml: 0, cantidad: 1, precioUnitario: 0 });
  }
  remove(i: number) {
    this.model.lineas.splice(i, 1);
    this.dirty.set(true);
  }
  product(l: SaleLine) {
    return this.options.productos.find((x) => x.id === l.productoId);
  }
  available(l: SaleLine) {
    return this.product(l)?.presentaciones.filter((v) => v.stock > 0) ?? [];
  }
  option(l: SaleLine) {
    return this.available(l).find((v) => v.ml === l.ml);
  }
  pick(l: SaleLine, id: number) {
    l.productoId = id;
    const variants = this.available(l);
    l.ml = variants.find((v) => v.ml === this.best)?.ml ?? variants[0]?.ml ?? 0;
    this.changeSize(l);
  }
  changeSize(l: SaleLine) {
    l.precioUnitario = this.option(l)?.precio ?? 0;
    this.dirty.set(true);
  }
  get subtotal() {
    return this.model.lineas.reduce((s, l) => s + cents(l.precioUnitario) * l.cantidad, 0) / 100;
  }
  get total() {
    return (cents(this.subtotal) - cents(this.model.descuento)) / 100;
  }
  get validName() {
    return this.model.nombreCliente.trim().length >= 2;
  }
  get validPhone() {
    return /^\d{9}$/.test(this.model.telefono);
  }
  lineError(l: SaleLine) {
    const v = this.option(l);
    if (!v) return this.submitted ? 'Selecciona un perfume y tamaño disponibles.' : '';
    const total = this.model.lineas
      .filter((x) => x.productoId === l.productoId && x.ml === l.ml)
      .reduce((s, x) => s + x.cantidad, 0);
    if (total > v.stock)
      return 'Solo quedan ' + v.stock + ' en ' + v.ml + ' ml para todas las filas.';
    if (!Number.isInteger(l.cantidad) || l.cantidad <= 0)
      return 'Ingresa una cantidad entera positiva.';
    if (
      !l.precioUnitario ||
      l.precioUnitario <= 0 ||
      cents(l.precioUnitario) / 100 !== l.precioUnitario
    )
      return 'Ingresa un precio positivo con hasta dos decimales.';
    const message = this.error();
    return message.includes(this.product(l)!.nombre + ' de ' + v.ml + ' ml') ||
      message.includes(this.product(l)!.nombre + ' no está activo')
      ? message
      : '';
  }
  async save(form: HTMLFormElement) {
    if (this.busy() || this.confirming() || this.sent()) return;
    this.submitted = true;
    this.error.set('');
    this.validation.set('');
    const m = this.model;
    if (this.subtotal > 99999999.99)
      return this.fail('El subtotal supera el máximo permitido de S/ 99 999 999.99.');
    if (
      !form.checkValidity() ||
      !this.validName ||
      !this.validPhone ||
      !m.lineas.length ||
      m.lineas.some((l) => this.lineError(l))
    ) {
      form.querySelector<HTMLElement>(':invalid')?.focus();
      return this.fail('Revisa los datos y el stock antes de registrar la venta.');
    }
    const lines = m.lineas.map(
      (l) =>
        this.product(l)!.nombre +
        ' · ' +
        l.ml +
        ' ml × ' +
        l.cantidad +
        ' · ' +
        this.money.transform(l.precioUnitario * l.cantidad),
    );
    const text = [
      '¿Registrar la venta pagada?',
      m.nombreCliente + ' · ' + this.date(m.fechaPedido),
      m.telefono +
        ' · ' +
        (this.options.puntos.find((p) => p.id === m.puntoId)?.nombre ?? 'Sin punto de entrega'),
      ...lines,
      'Descuento ' + this.money.transform(m.descuento),
      'Total ' + this.money.transform(this.total),
      'El servidor descontará el stock.',
    ].join('\n');
    this.confirming.set(true);
    const confirmed = await this.modal.ask(text, 'Guardar venta y descontar stock');
    this.confirming.set(false);
    if (!confirmed || this.destroyed.destroyed) return;
    // Conservamos el token de Java para cualquier reintento del mismo formulario.
    await this.write(this.api.sale(m), 'Venta registrada', () => {
      this.sent.set(true);
      void this.router.navigateByUrl('/admin/pedidos', { replaceUrl: true });
    });
  }
}
