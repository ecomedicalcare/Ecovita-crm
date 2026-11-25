import { AMBIENTES_ECF, type AmbienteEcf } from '@ecovita/shared';

/**
 * Servicios web de la DGII para el e-CF (fin-5b), según su documentación técnica: estado de los servicios, semilla de
 * autenticación y validarla firmada para recibir el token (válido ~1 hora). La base es configurable en el asistente.
 * Rutas: {base}/{testecf|certecf|ecf}/autenticacion/api/autenticacion/semilla y …/validarsemilla.
 */
export const rutaAmb = (a: AmbienteEcf) => AMBIENTES_ECF.find(([k]) => k === a)?.[2] ?? 'testecf';
export const urlSemilla = (base: string, a: AmbienteEcf) => `${base.replace(/\/+$/, '')}/${rutaAmb(a)}/autenticacion/api/autenticacion/semilla`;
export const urlValidar = (base: string, a: AmbienteEcf) => `${base.replace(/\/+$/, '')}/${rutaAmb(a)}/autenticacion/api/autenticacion/validarsemilla`;
const T = 20_000;
const corto = (t: string) => t.replace(/\s+/g, ' ').slice(0, 200);

export async function estatusServicios(url: string): Promise<string> {
  const r = await fetch(url, { signal: AbortSignal.timeout(T), headers: { Accept: 'application/json' } });
  const t = await r.text();
  if (!r.ok) throw new Error(`La DGII respondió ${r.status}: ${corto(t)}`);
  return corto(t) || 'Disponible';
}

export async function pedirSemilla(base: string, a: AmbienteEcf): Promise<string> {
  const r = await fetch(urlSemilla(base, a), { signal: AbortSignal.timeout(T), headers: { Accept: 'application/xml' } });
  const t = await r.text();
  if (!r.ok) throw new Error(`La DGII respondió ${r.status} al pedir la semilla: ${corto(t)}`);
  if (!/<SemillaModel[\s>]/.test(t)) throw new Error(`La respuesta no es una semilla de la DGII: ${corto(t)}`);
  return t.replace(/^﻿/, '').trim();
}

/** Envía la semilla firmada (multipart, campo «xml») y devuelve el token. */
export async function validarSemilla(base: string, a: AmbienteEcf, xmlFirmado: string): Promise<{ token: string; expira: string }> {
  const f = new FormData();
  f.append('xml', new Blob([xmlFirmado], { type: 'text/xml' }), 'semilla.xml');
  const r = await fetch(urlValidar(base, a), { method: 'POST', body: f, signal: AbortSignal.timeout(T), headers: { Accept: 'application/json' } });
  const t = await r.text();
  if (!r.ok) throw new Error(`La DGII rechazó la semilla firmada (${r.status}): ${corto(t)}`);
  let j: Record<string, unknown> = {};
  try { j = JSON.parse(t) as Record<string, unknown>; } catch { throw new Error(`Respuesta inesperada de la DGII: ${corto(t)}`); }
  const token = String(j.token ?? j.Token ?? '');
  if (!token) throw new Error(`La DGII no devolvió el token: ${corto(t)}`);
  return { token, expira: String(j.expira ?? j.Expira ?? '') };
}
