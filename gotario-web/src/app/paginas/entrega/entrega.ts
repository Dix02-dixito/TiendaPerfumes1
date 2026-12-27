import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { catchError, finalize, forkJoin, map, of, switchMap, throwError } from 'rxjs';
import { EntregaFormulario, Modalidad, PuntoEntrega, ResumenCarrito } from '../../core/api.modelos';
import { CarritoService, mensajeError } from '../../core/carrito.service';
import { TiendaService } from '../../core/tienda.service';
import { agruparBolsa } from '../../compartido/agrupar-bolsa';
import { MoneyPipe } from '../../compartido/soles.pipe';
import { Icon } from '../../compartido/icono/icono';

const modalidades = {
  LIMA: { titulo: 'Delivery Lima', texto: 'A tu dirección en Lima' },
  CONTRA_ENTREGA: { titulo: 'Contra entrega', texto: 'Pagas al recoger en un punto' },
  SHALOM: { titulo: 'Shalom', texto: 'Recojo en agencia, provincias' },
};
const campos = {
  nombreCliente: { etiqueta: 'Nombre y apellido', max: 120, autocompletar: 'name' },
  telefono: { etiqueta: 'Celular', max: 9, autocompletar: 'tel-national' },
  direccion: { etiqueta: 'Dirección y distrito', max: 250, autocompletar: 'street-address' },
  referencia: { etiqueta: 'Referencia (opcional)', max: 180, autocompletar: 'off' },
  dni: { etiqueta: 'DNI', max: 8, autocompletar: 'off' },
  agencia: { etiqueta: 'Agencia y ciudad de recojo', max: 160, autocompletar: 'off' },
};
type Campo = keyof typeof campos;
const orden: Record<Modalidad, Campo[]> = {
  LIMA: ['nombreCliente', 'telefono', 'direccion', 'referencia'],
  CONTRA_ENTREGA: ['nombreCliente', 'telefono'],
  SHALOM: ['nombreCliente', 'dni', 'telefono', 'agencia'],
};

@Component({
  selector: 'app-delivery',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, MoneyPipe, Icon],
  templateUrl: './entrega.html',
  styleUrl: './entrega.scss',
})
export class Delivery {
  readonly carrito = inject(CarritoService);
  readonly tienda = inject(TiendaService);
  private router = inject(Router);
  private destroy = inject(DestroyRef);
  private modal = viewChild.required<ElementRef<HTMLDialogElement>>('modal');
  readonly r = this.carrito.resumen;
  readonly filas = computed(() => agruparBolsa(this.r().items));
  readonly puntos = signal<PuntoEntrega[]>([]);
  readonly cargando = signal(true);
  readonly errorCarga = signal('');
  readonly enviando = signal(false);
  readonly error = signal('');
  readonly sinStock = computed(
    () =>
      /stock|agotado|ya no está disponible|ya no existe/i.test(this.error()) &&
      !/punto/i.test(this.error()),
  );
  readonly enlace = signal('');
  readonly mensaje = signal('');
  readonly errorVaciar = signal('');
  readonly modo = signal<Modalidad>('LIMA');
  readonly modalidades = modalidades;
  readonly opciones = Object.keys(modalidades) as Modalidad[];
  readonly campos = campos;
  readonly visibles = computed(() => orden[this.modo()]);
  readonly datos = signal<Record<Campo, string>>({
    nombreCliente: '',
    telefono: '',
    dni: '',
    direccion: '',
    referencia: '',
    agencia: '',
  });
  readonly puntoId = signal(0);
  readonly punto = computed(() => this.puntos().find((p) => p.id === this.puntoId()));
  readonly acepta = signal(false);
  readonly enviado = signal(false);
  readonly gratis = computed(() => this.modo() !== 'SHALOM' && this.r().gratis);
  readonly envio = computed(() => (this.gratis() ? 'Gratis' : 'Por confirmar con el vendedor'));
  private direccion = computed(() => {
    const d = this.datos();
    return (
      d.direccion.trim() + (d.referencia.trim() ? ' · Referencia: ' + d.referencia.trim() : '')
    );
  });
  readonly errores = computed(() => {
    const d = this.datos();
    const errores: Partial<Record<Campo | 'puntoId' | 'acepta', string>> = {};
    if (!/^\S+\s+\S+/u.test(d.nombreCliente.trim()) || !/\p{L}/u.test(d.nombreCliente))
      errores.nombreCliente = 'Escribe tu nombre completo.';
    if (!/^9\d{8}$/.test(d.telefono))
      errores.telefono = 'El celular debe tener 9 dígitos y empezar con 9.';
    if (this.modo() === 'LIMA') {
      if (d.direccion.trim().length < 5) errores.direccion = 'Escribe tu dirección con distrito.';
      if (this.direccion().length > 250)
        errores.referencia = 'La dirección y la referencia juntas superan los 250 caracteres.';
    } else if (this.modo() === 'SHALOM') {
      if (!/^\d{8}$/.test(d.dni)) errores.dni = 'El DNI debe tener 8 dígitos.';
      if (d.agencia.trim().length < 2) errores.agencia = 'Elige la agencia de recojo.';
    } else if (!this.punto()) errores.puntoId = 'Elige un punto activo.';
    if (!this.acepta()) errores.acepta = 'Acepta los términos para continuar.';
    return errores;
  });

  constructor() {
    this.cargar();
  }

  cargar() {
    this.cargando.set(true);
    this.errorCarga.set('');
    this.carrito
      .opcionesEntrega()
      .pipe(
        takeUntilDestroyed(this.destroy),
        finalize(() => this.cargando.set(false)),
      )
      .subscribe({
        next: (v) => this.actualizarPuntos(v.puntos),
        error: (e) => this.errorCarga.set(mensajeError(e)),
      });
  }
  private actualizarPuntos(puntos: PuntoEntrega[]) {
    this.puntos.set(puntos);
    if (!this.punto()) this.puntoId.set(0);
    if (!puntos.length && this.modo() === 'CONTRA_ENTREGA') this.cambiar('LIMA');
  }
  cambiar(m: Modalidad) {
    this.modo.set(m);
    this.enviado.set(false);
    this.error.set('');
  }
  escribir(c: Campo, input: HTMLInputElement) {
    if (c === 'telefono' || c === 'dni')
      input.value = input.value.replace(/\D/g, '').slice(0, campos[c].max);
    this.datos.update((d) => ({ ...d, [c]: input.value }));
  }
  private formulario(): EntregaFormulario {
    const d = this.datos();
    const base = {
      modalidad: this.modo(),
      nombreCliente: d.nombreCliente.trim(),
      telefono: d.telefono,
      aceptaTerminos: this.acepta(),
    };
    switch (base.modalidad) {
      case 'SHALOM':
        return { ...base, dni: d.dni, agencia: d.agencia.trim() };
      case 'CONTRA_ENTREGA':
        return { ...base, puntoId: this.puntoId() };
      case 'LIMA':
        return { ...base, direccion: this.direccion() };
    }
  }

  confirmar(form: HTMLFormElement) {
    if (this.enviando() || this.carrito.cargando() || this.carrito.vacio()) return;
    this.enviado.set(true);
    this.error.set('');
    const ordenCampos = [...this.visibles(), 'puntoId', 'acepta'] as const;
    const primero = ordenCampos.find((nombre) => this.errores()[nombre]);
    if (primero) {
      const campo = form.elements.namedItem(primero);
      if (campo instanceof HTMLElement) campo.focus();
      return;
    }
    const datos = this.formulario();
    const visto = this.r();
    this.enviando.set(true);
    this.carrito
      .opcionesEntrega()
      .pipe(
        switchMap(({ carrito, puntos }) => {
          this.actualizarPuntos(puntos);
          if (datos.modalidad === 'CONTRA_ENTREGA' && !this.punto())
            return throwError(() => new Error('Este punto ya no está disponible. Elige otro.'));
          // Detecta incluso una sustitución por otro perfume del mismo precio en otra pestaña.
          if (!mismaBolsa(visto, carrito))
            return throwError(
              () => new Error('Tu carrito cambió. Revisa el importe y confirma tu pedido.'),
            );
          const ids = [
            ...new Set(carrito.items.flatMap((i) => (i.productoId ? [i.productoId] : []))),
          ];
          const consultas = ids.map((id) =>
            this.tienda.producto(id).pipe(
              map((d) => [id, d.producto.marca.nombre] as const),
              catchError(() => of([id, ''] as const)),
            ),
          );
          return forkJoin({
            validacion: this.carrito.confirmarEntrega(datos),
            marcas: consultas.length ? forkJoin(consultas) : of([]),
          });
        }),
        takeUntilDestroyed(this.destroy),
        finalize(() => this.enviando.set(false)),
      )
      .subscribe({
        next: ({ validacion, marcas }) => {
          if (!/^https:\/\/wa\.me\/[1-9]\d{7,14}\?/.test(validacion.url)) {
            this.error.set('No se pudo obtener el enlace de WhatsApp.');
            return;
          }
          const url = new URL(validacion.url);
          const texto = mensajePedido(visto, datos, this.punto(), new Map(marcas), this.envio());
          url.searchParams.set('text', texto);
          this.mensaje.set(texto);
          this.enlace.set(url.href);
          this.errorVaciar.set('');
          this.modal().nativeElement.showModal();
          window.open(url.href, '_blank', 'noopener,noreferrer');
        },
        error: (e) => this.error.set(e instanceof HttpErrorResponse ? mensajeError(e) : e.message),
      });
  }
  vaciar() {
    if (this.carrito.cargando() || !confirm('¿Quieres vaciar tu bolsa y volver al inicio?')) return;
    this.carrito.vaciar().subscribe({
      next: () => {
        this.modal().nativeElement.close();
        void this.router.navigate(['/']);
      },
      error: (e: Error) => this.errorVaciar.set(e.message),
    });
  }
}

function mismaBolsa(a: ResumenCarrito, b: ResumenCarrito) {
  return (
    a.total === b.total &&
    a.ahorro === b.ahorro &&
    a.items.length === b.items.length &&
    a.items.every((i, n) => {
      const j = b.items[n];
      return (
        i.lineaId === j.lineaId &&
        i.cantidad === j.cantidad &&
        i.ml === j.ml &&
        i.productoId === j.productoId &&
        i.subtotal === j.subtotal
      );
    })
  );
}

export function mensajePedido(
  r: ResumenCarrito,
  d: EntregaFormulario,
  punto: PuntoEntrega | undefined,
  marcas: Map<number, string>,
  envio: string,
) {
  const soles = new MoneyPipe();
  const partes = ['Hola Gotario, quiero hacer este pedido:'];
  for (const fila of agruparBolsa(r.items)) {
    if (fila.pack)
      partes.push(
        '• ' +
          fila.nombre +
          ' (descuento ' +
          soles.transform(fila.ahorro) +
          '): ' +
          soles.transform(fila.total),
      );
    for (const i of fila.lineas) {
      const nombre = [marcas.get(i.productoId!), i.nombre].filter(Boolean).join(' ');
      partes.push(
        (fila.pack ? '   – ' : '• ') +
          nombre +
          ', decant ' +
          i.ml +
          ' ml × ' +
          i.cantidad +
          (fila.pack ? '' : ': ' + soles.transform(i.subtotal)),
      );
    }
  }
  partes.push(
    '',
    'Subtotal: ' + soles.transform(r.subtotal),
    'Descuentos: ' + (r.ahorro ? '-' : '') + soles.transform(r.ahorro),
    'Envío: ' + envio,
    'Total de productos: ' + soles.transform(r.total),
    '',
    'Modalidad: ' + modalidades[d.modalidad].titulo,
    'Nombre: ' + d.nombreCliente,
    'Celular: ' + d.telefono,
  );
  if (d.modalidad === 'LIMA') partes.push('Dirección: ' + d.direccion);
  if (d.modalidad === 'CONTRA_ENTREGA' && punto)
    partes.push(
      'Punto de entrega: ' + [punto.nombre, punto.referencia].filter(Boolean).join(' · '),
    );
  if (d.modalidad === 'SHALOM') partes.push('DNI: ' + d.dni, 'Agencia Shalom: ' + d.agencia);
  partes.push(
    'Pago: Yape, Plin o transferencia BCP (por coordinar).',
    'Acepto los términos y condiciones.',
  );
  return partes.join('\n');
}
