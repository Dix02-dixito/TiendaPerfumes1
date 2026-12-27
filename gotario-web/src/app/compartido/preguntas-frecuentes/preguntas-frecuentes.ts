import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TiendaService } from '../../core/tienda.service';
import { Icon } from '../icono/icono';
import { MoneyPipe } from '../soles.pipe';

@Component({
  selector: 'app-faq',
  imports: [Icon, RouterLink, MoneyPipe, NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './preguntas-frecuentes.html',
  styleUrl: './preguntas-frecuentes.scss',
})
export class FrequentlyAskedQuestions {
  readonly documento = input(false);
  readonly tienda = inject(TiendaService);

  reintentar() {
    this.tienda.cargarConfig().subscribe({ error: () => {} });
  }
}
