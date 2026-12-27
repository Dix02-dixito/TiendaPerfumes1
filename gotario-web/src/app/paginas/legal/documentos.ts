import { CanMatchFn, ResolveFn } from '@angular/router';

export const documentos = {
  faq: 'Preguntas frecuentes',
  terminos: 'Términos y condiciones',
  privacidad: 'Política de privacidad',
  envios: 'Envíos',
  cambios: 'Cambios',
  devoluciones: 'Devoluciones',
};

export type DocumentType = keyof typeof documentos;

export const documentoValido: CanMatchFn = (_, segmentos) =>
  Object.hasOwn(documentos, segmentos[1]?.path);

export const tituloDocumento: ResolveFn<string> = (ruta) =>
  documentos[ruta.params['tipo'] as DocumentType] + ' | Gotario';
