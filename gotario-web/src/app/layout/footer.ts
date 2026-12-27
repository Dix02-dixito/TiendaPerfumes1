import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { environment } from '../../environments/environment';
import { Icon } from '../shared/icon';

@Component({
  selector: 'app-footer',
  imports: [RouterLink, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <footer class="foot">
      <div class="wrap grid">
        <div>
          <a routerLink="/" class="logo"><app-icon name="drop" class="drop" />gotario</a>
          <p>Decants de perfumes originales en 3, 5 y 10 ml. Prueba antes de comprar el frasco.</p>
        </div>
        <nav><h4>Tienda</h4><a routerLink="/catalogo">Catálogo</a><a routerLink="/promociones">Promociones</a><a routerLink="/arma-tu-pack">Arma tu pack</a></nav>
        <nav><h4>Ayuda</h4><a routerLink="/contacto" fragment="faq">Preguntas frecuentes</a><a routerLink="/legal/envios">Envíos, cambios y devoluciones</a><a routerLink="/legal/terminos">Términos y condiciones</a><a routerLink="/legal/privacidad">Política de privacidad</a></nav>
        <nav><h4>Contacto</h4><a [href]="wa" target="_blank" rel="noopener">WhatsApp {{ env.whatsappTexto }}</a><a [href]="'mailto:' + env.correo">{{ env.correo }}</a></nav>
      </div>
      <div class="wrap legal">© {{ year }} Gotario · Pagos coordinados por Yape, Plin o transferencia BCP</div>
    </footer>
    <a class="wa-float" [href]="wa" target="_blank" rel="noopener" aria-label="Escríbenos por WhatsApp"><app-icon name="wa" /><span class="only-d">WhatsApp</span></a>`,
  styles: [`
    .foot{background:#111;color:#E9E9E9;padding:56px 0 24px;margin-top:64px}
    .grid{display:grid;grid-template-columns:1.4fr 1fr 1.2fr 1.2fr;gap:32px}
    .logo{display:flex;align-items:center;gap:6px;font:600 30px/1 'Cormorant Garamond',Georgia,serif;color:#fff;text-decoration:none}
    .drop{width:16px;height:18px;color:#D9808C}
    p{color:#BDBDBD;font-size:14px;max-width:32ch}
    h4{font:600 11px Inter,sans-serif;letter-spacing:.18em;text-transform:uppercase;color:#9A9A9A;margin-bottom:12px}
    nav{display:flex;flex-direction:column;gap:8px} a{color:#E9E9E9;text-decoration:none;font-size:14px} a:hover{color:#fff;text-decoration:underline}
    .legal{border-top:1px solid #2A2A2A;margin-top:40px;padding-top:18px;font-size:12px;color:#9A9A9A}
    .wa-float{position:fixed;right:18px;bottom:18px;z-index:40;display:flex;align-items:center;gap:8px;padding:12px 18px;border-radius:999px;background:#1F7A4D;color:#fff;font:600 14px Inter,sans-serif;text-decoration:none;box-shadow:0 10px 24px -10px rgba(0,0,0,.4)}
    @media(max-width:759px){.grid{grid-template-columns:1fr 1fr}.grid>div:first-child{grid-column:1/-1}.wa-float{padding:14px}}
  `],
})
export class Footer {
  readonly env = environment;
  readonly wa = `https://wa.me/${environment.whatsapp}`;
  readonly year = new Date().getFullYear();
}