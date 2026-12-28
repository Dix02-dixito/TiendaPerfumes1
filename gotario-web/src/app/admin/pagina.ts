import { HttpErrorResponse } from '@angular/common/http';
import { inject, signal, DestroyRef } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { firstValueFrom, Observable } from 'rxjs';
import { ToastService } from '../core/avisos.service';
import { TiendaService } from '../core/tienda.service';
import { mensajeError } from '../core/carrito.service';
import { AdminService } from './admin.service';
import { Confirmation } from './confirmacion/confirmacion';
import { ML_DESTACADO } from '../core/api.modelos';

export function adminError(e: unknown) {
  return e instanceof HttpErrorResponse ? mensajeError(e) : 'No se pudo completar la acción.';
}
export const today = () =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Lima' }).format(new Date());
export const displayDate = (iso: string) => iso?.slice(0, 10).split('-').reverse().join('/');
export const unavailable = 'Disponible cuando el servidor lo permita';
export const cents = (v: number) => Math.round((Number(v) + Number.EPSILON) * 100);
export abstract class AdminPage {
  readonly api = inject(AdminService);
  // ErroresApi devuelve un solo mensaje. Solo se asocia al campo si Java lo identifica.
  readonly validation = signal('');
  field(key: string) {
    const message = this.validation();
    return message.toLowerCase().includes(key.toLowerCase()) ? message : '';
  }
  serverError(e: unknown) {
    const text = adminError(e);
    this.validation.set(e instanceof HttpErrorResponse && e.status === 400 ? text : '');
    if (e instanceof HttpErrorResponse && (e.status === 401 || e.status === 403)) return;
    this.fail(text);
  }
  readonly toast = inject(ToastService);
  readonly store = inject(TiendaService);
  readonly router = inject(Router);
  readonly route = inject(ActivatedRoute);
  readonly modal = inject(Confirmation);
  readonly destroyed = inject(DestroyRef);
  readonly loading = signal(true);
  readonly failure = signal('');
  readonly busy = signal(false);
  readonly error = signal('');
  readonly dirty = signal(false);
  readonly sizes = [3, 5, 10];
  readonly best = ML_DESTACADO;
  readonly unavailable = unavailable;
  private sequence = 0;
  private urls = new Map<File, string>();
  constructor() {
    const warn = (e: BeforeUnloadEvent) => {
      if (this.dirty()) {
        e.preventDefault();
        e.returnValue = true;
      }
    };
    window.addEventListener('beforeunload', warn);
    this.destroyed.onDestroy(() => {
      window.removeEventListener('beforeunload', warn);
      this.clean();
    });
  }
  abstract load(): void;
  leave() {
    if (!this.api.user() || !this.dirty()) return true;
    if (this.busy()) return false;
    return this.modal.ask(
      'Hay cambios sin guardar. ¿Quieres salir y perderlos?',
      'Salir sin guardar',
    );
  }
  clean() {
    this.urls.forEach((u) => URL.revokeObjectURL(u));
    this.urls.clear();
  }
  async read<T>(request: Observable<T>, apply: (data: T) => void) {
    const seq = ++this.sequence;
    this.loading.set(true);
    this.failure.set('');
    this.error.set('');
    this.validation.set('');
    try {
      const data = await firstValueFrom(request);
      if (seq === this.sequence && !this.destroyed.destroyed) {
        this.clean();
        apply(data);
        this.dirty.set(false);
      }
    } catch (e) {
      if (seq === this.sequence)
        this.failure.set(e instanceof Error && !('status' in e) ? e.message : adminError(e));
    } finally {
      if (seq === this.sequence) this.loading.set(false);
    }
  }
  async write<T>(
    request: Observable<T>,
    message: string,
    done: (data: T) => void = () => this.load(),
  ) {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.validation.set('');
    try {
      const result = await firstValueFrom(request);
      if (this.destroyed.destroyed) return;
      this.dirty.set(false);
      this.toast.show(message);
      done(result);
    } catch (e) {
      this.serverError(e);
    } finally {
      this.busy.set(false);
    }
  }
  fail(text: string) {
    this.error.set(text);
    this.toast.show(text, 'err');
  }
  preview(file?: File | null, id?: number | null) {
    if (!file) return this.store.imagen(id);
    if (!this.urls.has(file)) this.urls.set(file, URL.createObjectURL(file));
    return this.urls.get(file)!;
  }
  files(event: Event, webp = false) {
    const field = event.target as HTMLInputElement;
    const selected = Array.from(field.files ?? []);
    field.value = '';
    const types = ['image/png', 'image/jpeg'];
    if (webp) types.push('image/webp');
    if (selected.some((f) => !types.includes(f.type) || f.size > 2097152 || !f.size)) {
      this.fail('Usa una foto ' + (webp ? 'JPG, PNG o WebP' : 'JPG o PNG') + ' de hasta 2 MB.');
      return [];
    }
    if (selected.length) this.dirty.set(true);
    return selected;
  }
}
