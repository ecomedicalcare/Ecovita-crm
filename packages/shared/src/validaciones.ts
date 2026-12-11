/**
 * Validadores del CRM = assets/js/validaciones.js (window.Validaciones), mismas reglas y mensajes.
 * Viven en el paquete compartido para que la web y la API validen igual.
 * Los validadores de formularios concretos (cita, login, cambio de contraseña, recordatorio) se migran
 * con su módulo (Agenda, Login, Perfil) usando estas mismas funciones.
 */
export const validarEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

export const validarTelefono = (telefono: string) => /^[\d\s()+-]{10,}$/.test(telefono);

export const validarNoVacio = (valor: string | null | undefined) => !!valor && valor.trim().length > 0;

export const validarLongitudMinima = (valor: string | null | undefined, minimo: number) =>
  !!valor && valor.trim().length >= minimo;

export const validarLongitudMaxima = (valor: string | null | undefined, maximo: number) =>
  !!valor && valor.trim().length <= maximo;

export const validarSoloLetras = (valor: string) => /^[a-záéíóúñA-ZÁÉÍÓÚÑ\s]+$/.test(valor);

/** La fecha es hoy o posterior. */
export function validarFechaFutura(fecha: string) {
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  return new Date(fecha) >= hoy;
}

/** Mayúscula, minúscula y número (el CRM calcula también «especial», pero no lo exige). */
export const validarFortalezaContrasena = (password: string) =>
  /[A-Z]/.test(password) && /[a-z]/.test(password) && /[0-9]/.test(password);

/** Mensajes en vivo que el CRM pone a todos los campos obligatorios, de correo y de teléfono. */
export const MENSAJES_VALIDACION = {
  requerido: 'Este campo es obligatorio',
  email: 'Formato de email inválido',
  telefono: 'Formato de teléfono inválido',
} as const;
