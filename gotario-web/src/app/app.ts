import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { Router, NavigationEnd, RouterOutlet } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { filter, map } from 'rxjs';
import { CarritoService } from './core/carrito.service';
import { TiendaService } from './core/tienda.service';
import { Header } from './estructura/encabezado/encabezado';
import { CartDrawer } from './estructura/bolsa-lateral/bolsa-lateral';
import { Footer } from './estructura/pie/pie';
import { ToastHost } from './estructura/avisos/avisos';
import { MoneyPipe } from './compartido/soles.pipe';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Header, CartDrawer, Footer, ToastHost, MoneyPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App implements OnInit {
  private router = inject(Router);
  readonly admin = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map((e) => /^\/admin(?:[/?#]|$)/.test(e.urlAfterRedirects)),
    ),
    { initialValue: location.pathname.startsWith('/admin') },
  );
  readonly tienda = inject(TiendaService);
  private carrito = inject(CarritoService);

  ngOnInit() {
    this.tienda.cargarConfig().subscribe({ error: () => {} });
    this.carrito.cargar().subscribe({ error: () => {} }); // recupera la bolsa de la sesión
  }
}
