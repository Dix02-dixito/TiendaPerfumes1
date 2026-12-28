import type { BannerPanel, Pack, Perfume } from '../core/api.modelos';

// Contratos de los controladores Java. Los importes de ventas ya registradas vienen del servidor.
export interface Session {
  user: { name: string; email: string; role: 'ADMIN' } | null;
}
export type Slots = (number | null)[];
export interface ProductRow {
  producto: Perfume;
  activo: boolean;
  version: number;
  ordenCatalogo: number | null;
  ordenInicio: number | null;
}
export interface Photo {
  id: number | null;
  orden: number;
  archivo?: File | null;
  quitar: boolean;
}
export interface SizePhoto {
  origen: string;
  archivo?: File | null;
}
export interface Photos {
  editada: boolean;
  fotoInicial: string;
  galeria: Photo[];
  tamanos: SizePhoto[];
}
export interface ProductEdit {
  datos: ProductRow;
  fotos: Photos;
}
export interface ProductInput {
  nombre: string;
  marcaId: number | null;
  publico: Perfume['publico'];
  ocasion: string;
  notas: string;
  descuento: number;
  version?: number;
  presentaciones: { precio: number | null; stock: number }[];
  foto?: File;
  fotos: Photos;
}
export interface Showcase {
  version: number;
  destacados: Slots;
  productos: ProductRow[];
}
export interface Option {
  id: number;
  nombre: string;
  activo: boolean;
}
export interface NewArrivals {
  edicion: {
    version: number;
    seleccion: Slots;
    favorito: number;
    imagenId: number | null;
    textoPortada: string | null;
  };
  productos: Option[];
}
export interface Campaign extends Omit<BannerPanel, 'productoId'> {
  productoId: number | null;
  imagen?: File;
  imagenMovil?: File;
  quitarMovil?: boolean;
}
export interface BannerData {
  banner: { cantidad: number; publicado: boolean; version: number; paneles: Campaign[] };
  productos: Option[];
}
export interface PackRow {
  pack: Omit<Pack, 'descuento' | 'mlPredeterminado'> & {
    descuento: number | null;
    mlPredeterminado: number | null;
  };
  activo: boolean;
  version: number;
}
export interface PackInput {
  nombre: string;
  etiqueta: string;
  descripcion: string;
  descuento: number | null;
  mlPredeterminado: number | null;
  tamanos: number[];
  productoIds: number[];
  ml: number[];
  cantidades: number[];
  version?: number;
}
export interface PointInput {
  nombre: string;
  referencia: string;
  orden: number;
  activo: boolean;
  version: number | null;
}
export interface Point extends PointInput {
  id: number;
}
export interface Sale {
  id: number;
  nombreCliente: string;
  telefono: string;
  direccion: string | null;
  fechaPedido: string;
  estado: string;
  subtotal: number;
  descuento: number;
  total: number;
  registroManual: boolean;
  fechaRegistro: string | null;
  detalles: { nombre: string; ml: number; cantidad: number; precio: number; subtotal: number }[];
}
export interface SaleOptions {
  token: string;
  fechaPedido: string;
  productos: {
    id: number;
    nombre: string;
    presentaciones: { ml: number; precio: number; stock: number }[];
  }[];
  puntos: Point[];
}
export interface SaleLine {
  productoId: number;
  ml: number;
  cantidad: number;
  precioUnitario: number;
}
export interface SaleInput {
  token: string;
  nombreCliente: string;
  telefono: string;
  fechaPedido: string;
  puntoId: number | null;
  descuento: number;
  lineas: SaleLine[];
}
export interface Ranking {
  id: number;
  nombre: string;
  activo: boolean;
  unidades: number;
  tresMl: number;
  cincoMl: number;
  diezMl: number;
  importe: number;
}
export interface Page<T> {
  filas: T[];
  numero: number;
  total: number;
  paginas: number;
  anterior: boolean;
  siguiente: boolean;
}
export interface Filters {
  periodo: 'semana' | 'mes' | 'fechas' | 'total';
  desde: string;
  hasta: string;
  paginaSinVentas: number;
}
export interface DashboardData {
  filtro: Filters & { hoy: string; inactividad: string; orden: string; paginaVentas: number };
  resumen: { pedidos: number; subtotal: number; descuentos: number; total: number };
  unidades: number;
  masVendidos: Ranking[];
  menosVendidos: Ranking[];
  presentaciones: { ml: number; unidades: number; importe: number }[];
  ventas: Page<Ranking>;
  sinVentas: Page<{ id: number; nombre: string; ultimaVenta: string | null; stock: number }>;
}
