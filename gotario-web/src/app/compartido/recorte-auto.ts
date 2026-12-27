import { Directive, ElementRef, inject } from '@angular/core';

/** Recorta el margen vacío de las fotos de frascos (una vez por imagen) */
const cache = new Map<string, Promise<string | null>>();
const MUESTRA = 360; // px para analizar: rápido y suficiente

function recortar(img: HTMLImageElement): Promise<string | null> {
  return new Promise(resolve => {
    try {
      const w = img.naturalWidth, h = img.naturalHeight;
      if (!w || !h) return resolve(null);
      const k = Math.min(1, MUESTRA / Math.max(w, h));
      const sw = Math.max(1, Math.round(w * k)), sh = Math.max(1, Math.round(h * k));
      const c = document.createElement('canvas'); c.width = sw; c.height = sh;
      const ctx = c.getContext('2d', { willReadFrequently: true })!;
      ctx.drawImage(img, 0, 0, sw, sh);
      const d = ctx.getImageData(0, 0, sw, sh).data;

      // color de fondo = promedio de las 4 esquinas
      const at = (x: number, y: number) => (y * sw + x) * 4;
      const esq = [at(0, 0), at(sw - 1, 0), at(0, sh - 1), at(sw - 1, sh - 1)];
      const bg = [0, 1, 2, 3].map(j => esq.reduce((t, i) => t + d[i + j], 0) / 4);
      const transparente = bg[3] < 20;

      let x0 = sw, y0 = sh, x1 = -1, y1 = -1;
      for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
        const i = at(x, y);
        const frasco = d[i + 3] > 24 && (transparente ||
          Math.abs(d[i] - bg[0]) + Math.abs(d[i + 1] - bg[1]) + Math.abs(d[i + 2] - bg[2]) > 42);
        if (frasco) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      }
      if (x1 < 0) return resolve(null);

      const pad = Math.round(Math.max(x1 - x0, y1 - y0) * 0.04); // aire mínimo alrededor
      x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad);
      x1 = Math.min(sw - 1, x1 + pad); y1 = Math.min(sh - 1, y1 + pad);
      if ((x1 - x0 + 1) / sw > 0.9 && (y1 - y0 + 1) / sh > 0.9) return resolve(null); // ya viene ajustada

      const X = Math.floor(x0 / k), Y = Math.floor(y0 / k);
      const out = document.createElement('canvas');
      out.width = Math.min(Math.ceil((x1 - x0 + 1) / k), w - X);
      out.height = Math.min(Math.ceil((y1 - y0 + 1) / k), h - Y);
      out.getContext('2d')!.drawImage(img, X, Y, out.width, out.height, 0, 0, out.width, out.height);
      out.toBlob(b => resolve(b ? URL.createObjectURL(b) : null), 'image/webp', 0.92);
    } catch {
      resolve(null); // imagen de otro dominio sin permiso: se deja tal cual
    }
  });
}

@Directive({ selector: 'img[appRecorte]', host: { '(load)': 'alCargar()' } })
export class AutoCrop {
  private img = inject<ElementRef<HTMLImageElement>>(ElementRef).nativeElement;

  alCargar() {
    const src = this.img.currentSrc || this.img.src;
    if (!src || src.startsWith('blob:') || src.startsWith('data:')) return;
    if (!cache.has(src)) cache.set(src, recortar(this.img));
    cache.get(src)!.then(url => {
      if (url && (this.img.currentSrc || this.img.src) === src) this.img.src = url;
    });
  }
}