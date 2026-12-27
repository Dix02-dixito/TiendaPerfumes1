import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ToastService } from '../../core/avisos.service';

@Component({
  selector: 'app-toast-host',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './avisos.html',
  styleUrl: './avisos.scss',
})
export class ToastHost { readonly toast = inject(ToastService); }
