import type { ComponentProps } from 'react';
import { MENSAJES_VALIDACION, validarEmail, validarTelefono } from '@ecovita/shared';

/** Reglas de los campos de Ecognia (Campos.tsx): formato al salir, mensaje y teclado del celular. */
export function validadorDe(type?: string, name?: string): [(v: string) => boolean, string] | null {
  if (type === 'email' || name === 'email') return [validarEmail, MENSAJES_VALIDACION.email];
  if (type === 'tel' || name === 'telefono') return [validarTelefono, MENSAJES_VALIDACION.telefono];
  return null;
}

/** Mensaje del campo: vacío y obligatorio, o con un formato que no cumple su regla; null si está bien. */
export function revisar(v: string, obligatorio?: boolean, regla?: [(v: string) => boolean, string] | null) {
  if (!v.trim()) return obligatorio ? MENSAJES_VALIDACION.requerido : null;
  return regla && !regla[0](v) ? regla[1] : null;
}

/** Al salir: lo vacío solo se marca si ya se escribió en el campo o si su Formulario intentó guardar (no al solo pasar). */
export function alSalir(
  el: HTMLInputElement | HTMLTextAreaElement,
  tocado: boolean,
  obligatorio?: boolean,
  regla?: [(v: string) => boolean, string] | null,
) {
  const forzar = tocado || el.form?.dataset.intento === '1';
  if (!el.value.trim() && !forzar) return null;
  return revisar(el.value, obligatorio, regla);
}

/**
 * Teclado del celular según el campo (FRM-010, 28-dic-2026): correo con @, teléfono con el teclado de marcar, cédula,
 * RNC y códigos con números. El autocompletado del navegador va apagado en correo y teléfono porque en el CRM casi
 * siempre son datos de otra persona (paciente, médico, proveedor): el navegador pondría los del usuario. El módulo
 * puede cambiar cualquiera pasando `inputMode` o `autoComplete` (p. ej. `autoComplete="email"` en el login).
 */
export function tecladoDe(type?: string, name?: string): Partial<ComponentProps<'input'>> {
  const n = (name ?? '').toLowerCase();
  if (type === 'email' || n === 'email' || n === 'correo')
    return { inputMode: 'email', autoComplete: 'off', autoCapitalize: 'none', spellCheck: false };
  if (type === 'tel' || /^(telefono|celular|movil|whatsapp)$/.test(n)) return { inputMode: 'tel', autoComplete: 'off' };
  if (/^(cedula|rnc|ncf|pasaporte_num|codigo_postal)$/.test(n)) return { inputMode: 'numeric', autoComplete: 'off' };
  if (type === 'number') return { inputMode: 'decimal' };
  return {};
}
