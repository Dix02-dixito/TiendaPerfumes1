import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ToastService } from '../core/toast.service';

@Component({
  selector: 'app-toast-host',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="host" aria-live="polite">@for (t of toast.toasts(); track t.id) { <div class="t" [class.err]="t.kind === 'err'">{{ t.text }}</div> }</div>`,
  styles: [`
    .host{position:fixed;left:50%;bottom:84px;transform:translateX(-50%);z-index:90;display:flex;flex-direction:column;gap:8px;width:min(92vw,420px)}
    .t{background:#111;color:#fff;padding:12px 16px;font-size:14px;border-radius:10px;animation:up .3s cubic-bezier(.2,.8,.2,1)}
    .t.err{background:#B42318}
    @keyframes up{from{transform:translateY(12px);opacity:0}}
  `],
})
export class ToastHost { readonly toast = inject(ToastService); }