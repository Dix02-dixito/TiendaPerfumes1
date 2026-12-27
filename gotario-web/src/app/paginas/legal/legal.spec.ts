import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.rutas';
import { API_URL } from '../../core/api.config';
import { TiendaService } from '../../core/tienda.service';
import { Footer } from '../../estructura/pie/pie';
import { Contact } from '../contacto/contacto';
import { NotFound } from '../no-encontrado/no-encontrado';
import { documentos } from './documentos';
import { Legal } from './legal';

describe('Contacto e información legal', () => {
  let http: HttpTestingController;
  let navegador: RouterTestingHarness;
  const config = { moneda: 'PEN', envioGratisDesde: 175, tamanos: [3, 5, 10], descuentoPack: 12 };

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes, withComponentInputBinding()),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_URL, useValue: '/api' },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    navegador = await RouterTestingHarness.create();
  });
  afterEach(() => http.verify());

  it('comparte el número y el correo de Contacto con el pie', async () => {
    await navegador.navigateByUrl('/contacto', Contact);
    const pie = TestBed.createComponent(Footer);
    pie.detectChanges();
    const pagina = navegador.routeNativeElement!;
    const wa = pagina.querySelector<HTMLAnchorElement>('.btn-wa')!;
    expect(wa.origin).toBe('https://wa.me');
    expect(wa.pathname).toBe('/51941247056');
    expect(new URL(wa.href).searchParams.get('text')).toContain('Hola');
    expect(pagina.textContent).toContain('+51 941 247 056');
    expect(pie.nativeElement.querySelector('.wa-float').href).toBe(wa.href);
    expect(pie.nativeElement.querySelector('a[href^="mailto:"]').href).toBe(
      pagina.querySelector<HTMLAnchorElement>('.btn-line')!.href,
    );
    expect(pie.nativeElement.querySelectorAll('a[href^="/info/"]')).toHaveLength(6);
  });

  it('presenta las siete respuestas con el umbral y el porcentaje de Java', async () => {
    TestBed.inject(TiendaService).cargarConfig().subscribe();
    http.expectOne('/api/configuracion').flush(config);
    await navegador.navigateByUrl('/contacto#faq', Contact);
    const pagina = navegador.routeNativeElement!;
    expect(pagina.querySelectorAll('details summary')).toHaveLength(7);
    expect(pagina.querySelector('app-faq')?.textContent).toContain('S/ 175.00');
    expect(pagina.querySelector('app-faq')?.textContent).toContain('12%');
    await navegador.navigateByUrl('/info/faq', Legal);
    expect(navegador.routeNativeElement!.querySelectorAll('article h2')).toHaveLength(7);
  });

  it('cambia de documento sin recargar y conserva el aviso de revisión legal', async () => {
    for (const [tipo, titulo] of Object.entries(documentos)) {
      await navegador.navigateByUrl('/info/' + tipo, Legal);
      const pagina = navegador.routeNativeElement!;
      expect(pagina.querySelector('h1')?.textContent).toBe(titulo);
      expect(pagina.querySelector('.aviso')?.textContent).toContain('asesoría legal');
      if (tipo === 'privacidad') expect(pagina.textContent).toContain('29733');
    }
  });

  it('redirige enlaces antiguos y muestra 404 para documentos y rutas inexistentes', async () => {
    await navegador.navigateByUrl('/legal/envios', Legal);
    expect(TestBed.inject(Router).url).toBe('/info/envios');
    for (const ruta of ['/info/desconocido', '/info/constructor', '/no-existe', '/info/faq/otro']) {
      await navegador.navigateByUrl(ruta, NotFound);
      const pagina = navegador.routeNativeElement!;
      expect(pagina.querySelector('h1')?.textContent).toContain('No encontramos esta página');
      expect(pagina.querySelector('a[href="/"]')).toBeTruthy();
      expect(pagina.querySelector('a[href="/catalogo"]')).toBeTruthy();
    }
  });

  it('permite reintentar Envíos sin presentar el importe inicial como confirmado', async () => {
    TestBed.inject(TiendaService)
      .cargarConfig()
      .subscribe({ error: () => {} });
    await navegador.navigateByUrl('/info/envios', Legal);
    const pagina = navegador.routeNativeElement!;
    expect(pagina.querySelector('.skel')).toBeTruthy();
    http.expectOne('/api/configuracion').flush({}, { status: 503, statusText: 'Unavailable' });
    navegador.detectChanges();
    expect(pagina.textContent).not.toContain('149.00');
    pagina.querySelector<HTMLButtonElement>('.error button')!.click();
    http.expectOne('/api/configuracion').flush(config);
    navegador.detectChanges();
    expect(pagina.textContent).toContain('S/ 175.00');
    expect(pagina.querySelector('.error')).toBeNull();
  });
});
