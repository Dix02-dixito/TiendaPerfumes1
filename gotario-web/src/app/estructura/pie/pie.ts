import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icon } from '../../compartido/icono/icono';
import { contacto } from '../../compartido/datos-contacto';

@Component({
  selector: 'app-footer',
  imports: [RouterLink, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pie.html',
  styleUrl: './pie.scss',
})
export class Footer {
  readonly contacto = contacto;
  readonly year = new Date().getFullYear();
}
