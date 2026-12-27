import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { environment } from '../../../environments/environment';
import { Icon } from '../../compartido/icono/icono';

@Component({
  selector: 'app-footer',
  imports: [RouterLink, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pie.html',
  styleUrl: './pie.scss',
})
export class Footer {
  readonly env = environment;
  readonly wa = `https://wa.me/${environment.whatsapp}`;
  readonly year = new Date().getFullYear();
}
