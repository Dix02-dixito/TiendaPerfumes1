import { CarritoItem } from '../core/api.modelos';

// Java devuelve una línea por componente. Dos packs iguales tienen grupos distintos.
export function agruparBolsa(items: CarritoItem[]) {
  const grupos = new Map<string, CarritoItem[]>();
  for (const item of items) {
    const id = item.grupoPack || item.lineaId;
    if (!grupos.has(id)) grupos.set(id, []);
    grupos.get(id)!.push(item);
  }
  return Array.from(grupos, ([id, lineas]) => {
    const item = lineas[0];
    const pack = !!item.grupoPack;
    const nombre = pack ? item.nombrePack || 'Pack personalizado' : item.nombre;
    // Sumar en céntimos únicamente para presentar juntas las líneas de Java.
    const total = lineas.reduce((s, i) => s + Math.round(i.subtotal * 100), 0) / 100;
    const ahorro = lineas.reduce((s, i) => s + Math.round(i.ahorro * 100), 0) / 100;
    return { id, lineas, item, pack, nombre, total, ahorro };
  });
}
