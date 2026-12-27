import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-pendiente',
  imports: [RouterLink],
  templateUrl: './pendiente.html',
  styleUrl: './pendiente.scss',
})
export class Pendiente { readonly title = input('Página'); }
