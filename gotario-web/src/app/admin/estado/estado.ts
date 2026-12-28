import { Component, ChangeDetectionStrategy } from '@angular/core';
import { input } from '@angular/core';
import type { AdminPage } from '../pagina';
@Component({
  selector: 'admin-estado',
  standalone: true,
  imports: [],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './estado.html',
  styleUrl: './estado.scss',
})
export class PageState {
  page = input.required<AdminPage>();
}
