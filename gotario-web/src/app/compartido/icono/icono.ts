import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';

const P: Record<string, string> = {
  stats: '<path d="M3 3v18h18M8 16V8m5 8V4m5 12v-5"/>',
  label: '<path d="M3 3h8l10 10-8 8L3 11Z"/><circle cx="8" cy="8" r="1"/>',
  sort: '<path d="M7 20V4l-4 4m4-4 4 4m6-4v16l-4-4m4 4 4-4"/>',
  star: '<path d="m12 2 3 7 7 .5-5 5 1 7-6-3.5-6 3.5 1-7-5-5L9 9z"/>',
  picture: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m5 20 10-9 6 6"/>',
  pin: '<path d="M19 10q0 4-7 12-7-8-7-12a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2"/>',
  store: '<path d="m3 10 2-6h14l2 6M5 11v9h14v-9M3 10h18M10 20v-6h4v6"/>',
  exit: '<path d="M10 3H4v18h6m0-9h11l-5-5m5 5-5 5"/>',
  bag: '<path d="M5 8h14l-1 12H6L5 8z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
  drop: '<path d="M12 3C8 8.5 5 12 5 15a7 7 0 0 0 14 0c0-3-3-6.5-7-12z" fill="currentColor" stroke="none"/>',
  cart: '<path d="M3 4h2l2.4 10.2a1 1 0 0 0 1 .8h8.9a1 1 0 0 0 1-.8L20 8H6.2"/><circle cx="9" cy="19" r="1.4"/><circle cx="17" cy="19" r="1.4"/>',
  gift: '<rect x="4" y="11" width="16" height="9"/><rect class="lid" x="3" y="7" width="18" height="4"/><path d="M12 7v13M12 7c-1.5-3-5-3-5-.5S12 7 12 7zm0 0c1.5-3 5-3 5-.5S12 7 12 7z"/>',
  mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m3 6 9 7 9-7"/>',
  wa: '<path d="M4 20l1.3-4A8 8 0 1 1 8 18.7L4 20z"/><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1-1.5-2-1-1 1c-1-.5-1.5-1-2-2l1-1-1-2L9 9.5z"/>',
};

@Component({
  selector: 'app-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './icono.html',
  styleUrl: './icono.scss',
})
export class Icon {
  private san = inject(DomSanitizer);
  readonly name = input.required<string>();
  // Los trazos son constantes propias del proyecto, por eso es seguro
  readonly svg = computed(() => this.san.bypassSecurityTrustHtml(
    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[this.name()] ?? ''}</svg>`));
}
