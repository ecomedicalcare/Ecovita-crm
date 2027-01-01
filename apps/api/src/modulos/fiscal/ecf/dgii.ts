import { AMBIENTES_ECF, type AmbienteEcf } from '@ecovita/shared';
import { salir } from '@/lib/salida';

/**
 * Servicios web de la DGII para el e-CF (fin-5b), según su documentación técnica: estado de los servicios, semilla de
 * autenticación y validarla firmada para recibir el token (válido ~1 hora). La base es configurable en el asistente.
 * Rutas: {base}/{testecf|certecf|ecf}/autenticacion/api/autenticacion/semilla y …/validarsemilla.
 */
export const rutaAmb = (a: AmbienteEcf) => AMBIENTES_ECF.find(([k]) => k === a)?.[2] ?? 'testecf';
export const urlSemilla = (base: string, a: AmbienteEcf) => `${base.replace(/\/+$/, '')}/${rutaAmb(a)}/autenticacion/api/autenticacion/semilla`;
export const urlValidar = (base: string, a: AmbienteEcf) => `${base.replace(/\/+$/, '')}/${rutaAmb(a)}/autenticacion/api/autenticacion/validarsemilla`;
const T = 20_000;
/** Las direcciones se pueden cambiar en el asistente, pero solo a otras de la DGII. */
const alaDgii = (url: string, init: RequestInit) => salir(url, init, { dominios: ['dgii.gov.do'] });
const corto = (t: string) => t.replace(/\s+/g, ' ').slice(0, 200);

export async function estatusServicios(url: string): Promise<string> {
  const r = await alaDgii(url, { signal: AbortSignal.timeout(T), headers: { Accept: 'application/json' } });
  const t = await r.text();
  if (!r.ok) throw new Error(`La DGII respondió ${r.status}: ${corto(t)}`);
  return corto(t) || 'Disponible';
}

export async function pedirSemilla(base: string, a: AmbienteEcf): Promise<string> {
  const r = await alaDgii(urlSemilla(base, a), { signal: AbortSignal.timeout(T), headers: { Accept: 'application/xml' } });
  const t = await r.text();
  if (!r.ok) throw new Error(`La DGII respondió ${r.status} al pedir la semilla: ${corto(t)}`);
  if (!/<SemillaModel[\s>]/.test(t)) throw new Error(`La respuesta no es una semilla de la DGII: ${corto(t)}`);
  return t.replace(/^﻿/, '').trim();
}

/** Envía la semilla firmada (multipart, campo «xml») y devuelve el token. */
export async function validarSemilla(base: string, a: AmbienteEcf, xmlFirmado: string): Promise<{ token: string; expira: string }> {
  const f = new FormData();
  f.append('xml', new Blob([xmlFirmado], { type: 'text/xml' }), 'semilla.xml');
  const r = await alaDgii(urlValidar(base, a), { method: 'POST', body: f, signal: AbortSignal.timeout(T), headers: { Accept: 'application/json' } });
  const t = await r.text();
  if (!r.ok) throw new Error(`La DGII rechazó la semilla firmada (${r.status}): ${corto(t)}`);
  let j: Record<string, unknown> = {};
  try { j = JSON.parse(t) as Record<string, unknown>; } catch { throw new Error(`Respuesta inesperada de la DGII: ${corto(t)}`); }
  const token = String(j.token ?? j.Token ?? '');
  if (!token) throw new Error(`La DGII no devolvió el token: ${corto(t)}`);
  return { token, expira: String(j.expira ?? j.Expira ?? '') };
}

/** Respuesta común de la DGII a un envío o una consulta (fin-5c1). */
export interface RespuestaDgii { trackId: string; codigo: number | null; estado: string; mensajes: { codigo: string; valor: string }[]; secuenciaUtilizada: boolean | null }
const leerJson = async (r: Response, que: string): Promise<Record<string, unknown>> => {
  const t = await r.text();
  if (r.status === 401) throw new Error('La DGII no aceptó el token (401): se pedirá uno nuevo.');
  if (r.status >= 500 || r.status === 429) throw new Error(`La DGII no respondió bien (${r.status}) al ${que}: se reintenta.`);
  let j: Record<string, unknown> = {};
  try { j = JSON.parse(t) as Record<string, unknown>; } catch { throw new Error(`Respuesta inesperada de la DGII al ${que} (${r.status}): ${corto(t)}`); }
  return j;
};
const respuesta = (j: Record<string, unknown>): RespuestaDgii => ({
  trackId: String(j.trackId ?? j.TrackId ?? ''), codigo: j.codigo === undefined && j.Codigo === undefined ? null : Number(j.codigo ?? j.Codigo),
  estado: String(j.estado ?? j.Estado ?? ''), secuenciaUtilizada: j.secuenciaUtilizada === undefined ? null : !!j.secuenciaUtilizada,
  mensajes: (Array.isArray(j.mensajes) ? j.mensajes : Array.isArray(j.Mensajes) ? j.Mensajes : j.error ? [{ codigo: '', valor: j.error }] : [])
    .map((m: unknown) => { const x = (typeof m === 'string' ? { valor: m } : m) as Record<string, unknown>; return { codigo: String(x.codigo ?? x.Codigo ?? ''), valor: String(x.valor ?? x.Valor ?? x.mensaje ?? '') }; }),
});
const multipart = (xml: string, nombre: string) => { const f = new FormData(); f.append('xml', new Blob([xml], { type: 'text/xml' }), nombre); return f; };

/** e-CF completo → recepción de la DGII; devuelve el TrackId para consultar el resultado. */
export async function enviarEcfDgii(base: string, a: AmbienteEcf, token: string, xml: string, nombre: string): Promise<RespuestaDgii> {
  const r = await alaDgii(`${base.replace(/\/+$/, '')}/${rutaAmb(a)}/recepcion/api/FacturasElectronicas`, { method: 'POST', body: multipart(xml, nombre),
    signal: AbortSignal.timeout(T * 2), headers: { Accept: 'application/json', Authorization: `Bearer ${token}` } });
  return respuesta(await leerJson(r, 'enviar el e-CF'));
}

/** Resumen de consumo (RFCE) → recepción de facturas de consumo (dominio fc): responde el estado al momento. */
export async function enviarRfceDgii(fc: string, a: AmbienteEcf, token: string, xml: string, nombre: string): Promise<RespuestaDgii> {
  const r = await alaDgii(`${fc.replace(/\/+$/, '')}/${rutaAmb(a)}/recepcionfc/api/recepcion/ecf`, { method: 'POST', body: multipart(xml, nombre),
    signal: AbortSignal.timeout(T * 2), headers: { Accept: 'application/json', Authorization: `Bearer ${token}` } });
  return respuesta(await leerJson(r, 'enviar el resumen de consumo'));
}

/** Resultado de un TrackId: 0 no encontrado, 1 aceptado, 2 rechazado, 3 en proceso, 4 aceptado condicional. */
export async function consultarTrackDgii(base: string, a: AmbienteEcf, token: string, trackId: string): Promise<RespuestaDgii> {
  const r = await alaDgii(`${base.replace(/\/+$/, '')}/${rutaAmb(a)}/consultaresultado/api/Consultas/Estado?trackid=${encodeURIComponent(trackId)}`,
    { signal: AbortSignal.timeout(T), headers: { Accept: 'application/json', Authorization: `Bearer ${token}` } });
  return respuesta(await leerJson(r, 'consultar el TrackId'));
}

/** ANECF (anulación de rangos de e-NCF no usados) → la DGII responde al momento si lo acepta (flu-2 / H2). */
export async function enviarAnecfDgii(base: string, a: AmbienteEcf, token: string, xml: string, nombre: string): Promise<RespuestaDgii> {
  const r = await alaDgii(`${base.replace(/\/+$/, '')}/${rutaAmb(a)}/anulacionrangos/api/operaciones/anularrango`, { method: 'POST', body: multipart(xml, nombre),
    signal: AbortSignal.timeout(T * 2), headers: { Accept: 'application/json', Authorization: `Bearer ${token}` } });
  return respuesta(await leerJson(r, 'enviar el ANECF'));
}

/** TrackIds que la DGII tiene para un e-NCF (investigación DGII, punto 3): vacío = nunca llegó. El más reciente primero. */
export async function consultarTrackIdsDgii(base: string, a: AmbienteEcf, token: string, rnc: string, encf: string): Promise<string[]> {
  const r = await alaDgii(`${base.replace(/\/+$/, '')}/${rutaAmb(a)}/consultatrackids/api/trackids/consulta?rncemisor=${encodeURIComponent(rnc.replace(/\D/g, ''))}&encf=${encodeURIComponent(encf)}`,
    { signal: AbortSignal.timeout(T), headers: { Accept: 'application/json', Authorization: `Bearer ${token}` } });
  if (r.status === 404) return [];
  const t = await r.text();
  if (r.status === 401) throw new Error('La DGII no aceptó el token (401): se pedirá uno nuevo.');
  if (r.status >= 500 || r.status === 429) throw new Error(`La DGII no respondió bien (${r.status}) al consultar el e-NCF: se reintenta.`);
  let j: unknown = [];
  try { j = JSON.parse(t); } catch { throw new Error(`Respuesta inesperada de la DGII al consultar el e-NCF (${r.status}): ${corto(t)}`); }
  const l = (Array.isArray(j) ? j : []) as Record<string, unknown>[];
  return l.map((x) => ({ id: String(x.trackId ?? x.TrackId ?? ''), f: String(x.fechaRecepcion ?? x.FechaRecepcion ?? '') })).filter((x) => x.id).sort((p, q) => q.f.localeCompare(p.f)).map((x) => x.id);
}
