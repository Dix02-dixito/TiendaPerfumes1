export type Ml = 3 | 5 | 10;
export const ML_DESTACADO = 5; // «Más vendido»

export interface MarcaDto { id: number; nombre: string; }
export interface Pagina<T> { items: T[]; pagina: number; paginas: number; total: number; }

export interface Presentacion { ml: number; precio: number; precioFinal: number; stock: number; imagenId?: number; }

export interface Perfume {
  id: number;
  nombre: string;
  marca: MarcaDto;
  publico: 'Hombre' | 'Mujer' | 'Unisex';
  ocasion?: string;
  notas?: string;
  descuento: number;
  imagenId?: number;
  conStock: boolean;
  presentaciones: Presentacion[];
}

export interface FotoRef { id: number; descripcion?: string; }
export interface Galeria { inicial?: FotoRef; fotos: FotoRef[]; tamanos: Record<string, FotoRef>; }

export interface DetalleProducto { producto: Perfume; fotos: Galeria; sugerencias: Perfume[]; }

export interface VariantePack { ml: number; base: number; total: number; stock: number; }
export interface PackDetalle { producto: Perfume; ml: number; cantidad: number; }
export interface Pack {
  id: number;
  nombre: string;
  descripcion?: string;
  etiqueta?: string;
  imagenId?: number;
  descuento: number;
  mlPredeterminado: number;
  tamanos: number[];
  detalles: PackDetalle[];
  variantes: VariantePack[];
  desde?: VariantePack;
}
export interface DetallePack { pack: Pack; ml: number; fotos: Record<string, Galeria>; sugerencias: Pack[]; }

export interface BannerPanel {
  id: number; orden: number; imagenId?: number; imagenMovilId?: number;
  productoId?: number; productoActivo: boolean; productoNombre?: string;
  descripcion?: string; etiqueta?: string; titulo?: string; textoEnlace?: string;
}
export interface Novedad { posicion: number; imagenId?: number; textoPortada?: string; favorito: boolean; producto: Perfume; }
export interface Inicio { destacados: Perfume[]; banner: BannerPanel[]; novedades: Novedad[]; descuentoMaximo: number; packs: Pack[]; }

export interface Configuracion { moneda: string; envioGratisDesde: number; tamanos: number[]; descuentoPack: number; }

export interface CarritoItem {
  lineaId: string; productoId?: number; imagenId?: number; packId?: number;
  nombre: string; ml: number; cantidad: number;
  packPersonalizado?: boolean; grupoPack?: string; nombrePack?: string; varianteMl?: number;
  precio: number; precioBase: number; descuento: number; subtotal: number; ahorro: number;
}
export interface ResumenCarrito {
  items: CarritoItem[]; cantidad: number; subtotal: number; ahorro: number; total: number;
  gratis: boolean; falta: number; porcentaje: number;
}
export interface VistaCarrito { carrito: ResumenCarrito; sugerencias: Perfume[]; }

export interface LineaPack { productoId: number; imagenId?: number; nombre: string; ml: number; cantidad: number; precio: number; subtotal: number; error?: string; }
export interface ResumenPack { items: LineaPack[]; subtotal: number; ahorro: number; total: number; perfumes: number; unidades: number; faltantes: number; listo: boolean; }

export interface PuntoEntrega { id: number; nombre: string; referencia?: string; }
export interface VistaEntrega { fotosPorTamano: Record<string, FotoRef>; puntos: PuntoEntrega[]; carrito: ResumenCarrito; }
export type Modalidad = 'LIMA' | 'CONTRA_ENTREGA' | 'SHALOM';
export interface EntregaFormulario {
  modalidad: Modalidad; nombreCliente: string; telefono: string;
  direccion?: string; dni?: string; agencia?: string; puntoId?: number; aceptaTerminos: boolean;
}

export interface FiltrosCatalogo {
  q?: string; marca?: string; ocasion?: string; estilo?: string;
  seccion?: 'Todo' | 'Hombre' | 'Mujer'; orden?: string; pagina?: number;
}

/* Ayudas */
export const presentacion = (p: Perfume, ml: number) => p.presentaciones.find(x => x.ml === ml);
/** 5 ml si hay stock; si no, el primero disponible */
export const mlInicial = (p: Perfume): number =>
  (presentacion(p, ML_DESTACADO)?.stock ?? 0) > 0 ? ML_DESTACADO
    : (p.presentaciones.find(x => x.stock > 0)?.ml ?? p.presentaciones[0]?.ml ?? ML_DESTACADO);
