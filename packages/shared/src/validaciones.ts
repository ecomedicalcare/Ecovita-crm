/**
 * Validadores de Ecognia para los campos comunes (correo, teléfono, obligatorio, largo).
 * Viven en el paquete compartido para que la web y la API validen igual; cada formulario arma su esquema Zod con
 * estas mismas funciones y mensajes (FRM-016, 28-dic-2026).
 */
export const validarEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

/**
 * Teléfono: solo dígitos, espacios, paréntesis, + y guiones, con 10 a 15 dígitos de verdad (FRM-009, 28-dic-2026:
 * antes «((((((((((» pasaba porque se contaban los símbolos). 809-555-1234 y +1 (829) 555-1234 son válidos.
 */
export const validarTelefono = (telefono: string) => {
  if (!/^[\d\s()+-]+$/.test(telefono)) return false;
  const digitos = telefono.replace(/\D/g, '').length;
  return digitos >= 10 && digitos <= 15;
};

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

/** Mensajes en vivo de los campos obligatorios, de correo y de teléfono: dicen qué falta, con un ejemplo (FRM-009). */
export const MENSAJES_VALIDACION = {
  requerido: 'Este campo es obligatorio',
  email: 'Escribe un correo como nombre@correo.com',
  telefono: 'Escribe un teléfono de 10 dígitos, como 809-555-1234',
} as const;
