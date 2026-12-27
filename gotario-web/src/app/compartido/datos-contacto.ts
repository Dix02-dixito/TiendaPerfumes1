import { environment } from '../../environments/environment';

const numero = environment.whatsapp;
const saludo = '¡Hola, Gotario! Quisiera consultar sobre sus perfumes.';

export const contacto = {
  telefono: numero.replace(/^51(\d{3})(\d{3})(\d{3})$/, '+51 $1 $2 $3'),
  whatsapp: `https://wa.me/${numero}?text=${encodeURIComponent(saludo)}`,
  correo: environment.correo,
  mailto: 'mailto:' + environment.correo,
};
