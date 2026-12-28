import { adminError } from '../pagina';
import { Component, ChangeDetectionStrategy } from '@angular/core';
import { inject, signal } from '@angular/core';
import { RouterLink, RouterOutlet, RouterLinkActive, Router, NavigationEnd } from '@angular/router';
import { firstValueFrom, filter, map } from 'rxjs';
import { toSignal } from '@angular/core/rxjs-interop';
import { AdminService } from '../admin.service';
import { Confirmation, ConfirmationDialog } from '../confirmacion/confirmacion';
import { Icon } from '../../compartido/icono/icono';
import { CarritoService } from '../../core/carrito.service';
import { ToastService } from '../../core/avisos.service';
@Component({
  selector: 'admin-estructura',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, RouterOutlet, Icon, ConfirmationDialog],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './estructura.html',
  styleUrl: './estructura.scss',
})
export class AdminLayout {
  private api = inject(AdminService);
  private cart = inject(CarritoService);
  private toast = inject(ToastService);
  page?: import('../pagina').AdminPage;
  modal = inject(Confirmation);
  router = inject(Router);
  closing = signal(false);
  section = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map((e) => e.urlAfterRedirects.split(/[/?#]/)[2]),
    ),
    { initialValue: this.router.url.split(/[/?#]/)[2] },
  );
  links = [
    ['dashboard', 'Dashboard', 'stats'],
    ['productos', 'Productos y stock', 'drop'],
    ['marcas', 'Marcas', 'label'],
    ['orden', 'Orden y destacados', 'sort'],
    ['nuevos-ingresos', 'Nuevos ingresos', 'star'],
    ['banner', 'Banner', 'picture'],
    ['promociones', 'Promociones y packs', 'gift'],
    ['puntos', 'Puntos contra entrega', 'pin'],
    ['pedidos', 'Pedidos', 'bag'],
  ];
  change(select: HTMLSelectElement) {
    const value = select.value;
    select.value = this.section();
    if (value === 'salir') void this.logout();
    else void this.router.navigateByUrl(value === 'tienda' ? '/' : '/admin/' + value);
  }
  async logout() {
    if (this.closing()) return;
    if (
      this.page?.dirty() &&
      !(await this.modal.ask(
        'Hay cambios sin guardar. ¿Cerrar sesión y descartarlos?',
        'Cerrar sesión',
      ))
    )
      return;
    this.closing.set(true);
    try {
      await firstValueFrom(this.api.logout());
      this.cart.cargar().subscribe({ error: () => {} });
      await this.router.navigateByUrl('/admin', { replaceUrl: true });
    } catch (e) {
      this.toast.show(adminError(e), 'err');
    } finally {
      this.closing.set(false);
    }
  }
}
