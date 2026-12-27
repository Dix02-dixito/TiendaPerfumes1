import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icon } from '../../compartido/icono/icono';
import { contacto } from '../../compartido/datos-contacto';
import { FrequentlyAskedQuestions } from '../../compartido/preguntas-frecuentes/preguntas-frecuentes';

@Component({
  selector: 'app-contact',
  imports: [RouterLink, Icon, FrequentlyAskedQuestions],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './contacto.html',
  styleUrl: './contacto.scss',
})
export class Contact {
  readonly contacto = contacto;
}
