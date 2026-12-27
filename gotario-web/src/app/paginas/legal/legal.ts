import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FrequentlyAskedQuestions } from '../../compartido/preguntas-frecuentes/preguntas-frecuentes';
import { MoneyPipe } from '../../compartido/soles.pipe';
import { contacto } from '../../compartido/datos-contacto';
import { TiendaService } from '../../core/tienda.service';
import { documentos, DocumentType } from './documentos';

@Component({
  selector: 'app-legal',
  imports: [RouterLink, FrequentlyAskedQuestions, MoneyPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './legal.html',
  styleUrl: './legal.scss',
})
export class Legal {
  readonly tipo = input.required<DocumentType>();
  readonly titulo = computed(() => documentos[this.tipo()]);
  readonly contacto = contacto;
  readonly tienda = inject(TiendaService);

  reintentar() {
    this.tienda.cargarConfig().subscribe({ error: () => {} });
  }
}
