import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class FlyService {
  private target: HTMLElement | null = null;
  readonly volando = signal(false);
  readonly llegada = signal(0);

  registrar(el: HTMLElement) {
    this.target = el;
  }

  volar(desde?: HTMLElement | null, origen?: HTMLElement): Promise<void> {
    const to = this.target;
    const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!desde || !to || quieto) {
      this.llegada.update((n) => n + 1);
      return Promise.resolve();
    }

    const foto = desde.getBoundingClientRect();
    const b = to.getBoundingClientRect();
    // Si la bandeja ya quedó fuera de la pantalla, el vuelo comienza en el botón.
    const inicio = origen?.getBoundingClientRect();
    const oculto =
      foto.bottom <= b.bottom ||
      foto.top >= innerHeight ||
      foto.right <= 0 ||
      foto.left >= innerWidth;
    const a =
      inicio && oculto
        ? new DOMRect(
            inicio.left + (inicio.width - foto.width) / 2,
            inicio.top - foto.height / 2,
            foto.width,
            foto.height,
          )
        : foto;
    const g = desde.cloneNode(true) as HTMLElement;
    Object.assign(g.style, {
      position: 'fixed',
      left: `${a.left}px`,
      top: `${a.top}px`,
      width: `${a.width}px`,
      height: `${a.height}px`,
      margin: '0',
      maxWidth: 'none',
      maxHeight: 'none',
      opacity: '1',
      animation: 'none',
      zIndex: '1100',
      pointerEvents: 'none',
      objectFit: 'contain',
    });
    document.body.appendChild(g);
    const dx = b.left + b.width / 2 - (a.left + a.width / 2),
      dy = b.top + b.height / 2 - (a.top + a.height / 2);

    this.volando.set(true);
    return g
      .animate(
        [
          { transform: 'translate(0,0) scale(1)' },
          {
            transform: `translate(${dx * 0.45}px,${dy * 0.45 - 120}px) scale(.55) rotate(-12deg)`,
            offset: 0.5,
          },
          { transform: `translate(${dx}px,${dy}px) scale(.1) rotate(-20deg)`, opacity: 0.4 },
        ],
        { duration: 780, easing: 'cubic-bezier(.5,0,.3,1)' },
      )
      .finished.then(() => {
        g.remove();
        this.volando.set(false);
        this.llegada.update((n) => n + 1);
      });
  }
}
