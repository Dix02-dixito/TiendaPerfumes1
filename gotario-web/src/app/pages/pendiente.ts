import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-pendiente',
  imports: [RouterLink],
  template: `<section class="wrap" style="padding:96px 0;text-align:center">
    <p class="eyebrow">Próxima entrega</p><h1 style="font-size:48px;margin:8px 0 24px">{{ title() }}</h1>
    <a class="btn btn-line btn-pill" routerLink="/">Volver al inicio</a></section>`,
})
export class Pendiente { readonly title = input('Página'); }