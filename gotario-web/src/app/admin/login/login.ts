import { HttpErrorResponse } from '@angular/common/http';
import { adminError } from '../pagina';
import { Component, ChangeDetectionStrategy } from '@angular/core';
import { inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { Icon } from '../../compartido/icono/icono';
import { AdminService } from '../admin.service';
@Component({
  selector: 'admin-login',
  standalone: true,
  imports: [RouterLink, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './login.html',
  styleUrl: './login.scss',
})
export class Login {
  api = inject(AdminService);
  router = inject(Router);
  show = signal(false);
  busy = signal(true);
  error = signal('');
  offline = signal(false);
  ngOnInit() {
    this.check();
  }
  async check() {
    this.busy.set(true);
    this.offline.set(false);
    this.error.set('');
    try {
      if ((await firstValueFrom(this.api.session())).user) await this.enter();
    } catch {
      this.offline.set(true);
      this.error.set('No se pudo verificar tu sesión.');
    } finally {
      this.busy.set(false);
    }
  }
  enter() {
    return this.router.navigateByUrl('/admin/dashboard', { replaceUrl: true });
  }
  async login(email: string, password: HTMLInputElement) {
    if (this.busy()) return;
    if (!email.trim() || !password.value.trim()) {
      this.error.set('Escribe tu correo y contraseña.');
      return;
    }
    this.busy.set(true);
    this.error.set('');
    try {
      const request = firstValueFrom(this.api.login(email.trim(), password.value));
      password.value = '';
      this.show.set(false);
      if ((await request).user) await this.enter();
    } catch (e) {
      this.error.set(
        e instanceof HttpErrorResponse && e.status === 401
          ? 'Correo o contraseña incorrectos.'
          : adminError(e),
      );
    } finally {
      this.busy.set(false);
    }
  }
}
