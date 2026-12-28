import { Component, ChangeDetectionStrategy } from '@angular/core';
import { inject, Injectable, signal, viewChild, ElementRef, effect } from '@angular/core';
@Injectable({ providedIn: 'root' })
export class Confirmation {
  readonly prompt = signal<{
    message: string;
    action: string;
    resolve: (ok: boolean) => void;
  } | null>(null);
  ask(message: string, action = 'Confirmar') {
    if (this.prompt()) return Promise.resolve(false);
    return new Promise<boolean>((resolve) => this.prompt.set({ message, action, resolve }));
  }
  answer(ok: boolean) {
    this.prompt()?.resolve(ok);
    this.prompt.set(null);
  }
}
@Component({
  selector: 'admin-confirmacion',
  standalone: true,
  imports: [],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './confirmacion.html',
  styleUrl: './confirmacion.scss',
})
export class ConfirmationDialog {
  model = inject(Confirmation);
  dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  constructor() {
    effect(() => {
      if (this.model.prompt()) this.dialog().nativeElement.showModal();
      else this.dialog().nativeElement.close();
    });
  }
  ngOnDestroy() {
    this.model.answer(false);
  }
}
