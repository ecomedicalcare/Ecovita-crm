import { fechaFirmaEcf, TOPE_RFCE, type EstadoEnvioEcf, type MensajeDgii } from '@ecovita/shared';
import { ej, sel, tx, uno, type Cliente } from '@/lib/pg';
import { procesarColaAnecf } from './anecf';
import { ajustesEcf } from './estado';
import { datosEcfDe } from './datos';
import { consultarTrackDgii, consultarTrackIdsDgii, enviarEcfDgii, enviarRfceDgii, type RespuestaDgii } from './dgii';
import { firmarXml } from './firma';
import { certificadoActual, olvidarToken, tokenDgii } from './token';
import { totalesEcf, xmlEcf, xmlRfce } from './xml';

/**
 * Cola de envío del e-CF (fin-5c1). Al emitir (en la misma transacción) se arma el XML, se firma y quedan fijos la fecha
 * de firma y el código de seguridad (los 6 primeros caracteres de la firma) para el PDF y el QR. Después se envía:
 * el e-CF completo (TrackId → se consulta hasta tener respuesta) o, si es consumo E32 de menos de RD$250,000, el resumen
 * RFCE (responde al momento). Sin conexión o con la DGII caída queda «error» y se reintenta solo (1, 2, 4… hasta 60 min).
 */
const espera = (n: number) => Math.min(60, 2 ** Math.max(0, n - 1));
const nombreXml = (rnc: string, encf: string) => `${rnc.replace(/\D/g, '')}${encf}.xml`;

/** Arma y firma el e-CF del documento recién emitido; devuelve el código de seguridad y la fecha de firma. */
export async function prepararEcf(c: Cliente, docId: number, uid: number): Promise<{ codigo: string; fecha_firma: string; resumen: boolean }> {
  const a = await ajustesEcf();
  if (a.conector !== 'directo') throw new Error('El envío por proveedor tecnológico todavía no está disponible: usa la conexión directa con la DGII.');
  const d = await datosEcfDe(c, docId), cert = await certificadoActual(), ahora = new Date(), fecha = fechaFirmaEcf(ahora);
  const firmado = firmarXml(xmlEcf(d, fecha), cert.llave, cert.certB64);
  const codigo = (firmado.match(/<SignatureValue>([^<]{6})/) ?? [])[1];
  if (!codigo) throw new Error('No se pudo obtener el código de seguridad de la firma.');
  const t = totalesEcf(d), resumen = d.tipo === '32' && t.total < TOPE_RFCE;
  const rfce = resumen ? firmarXml(xmlRfce(d, codigo), cert.llave, cert.certB64) : null;
  await ej(`INSERT INTO finanzas.ecf_envios (documento_id, encf, tipo, ambiente, resumen, monto_total, xml, xml_resumen, codigo_seguridad, fecha_firma, creado_por)
    VALUES (:docId, :encf, :tipo, :amb, :resumen, :total, :xml, :rfce, :codigo, :fecha, :uid)`,
  { docId, encf: d.encf, tipo: d.tipo, amb: a.ambiente, resumen, total: t.total, xml: firmado, rfce, codigo, fecha, uid }, c);
  await ej(`UPDATE ventas.documentos SET codigo_seguridad = :codigo, fecha_firma = :ts WHERE id = :docId`, { codigo, ts: ahora.toISOString(), docId }, c);
  return { codigo, fecha_firma: fecha, resumen };
}

function estadoDe(r: RespuestaDgii): EstadoEnvioEcf {
  const e = r.estado.toLowerCase();
  if (r.codigo === 1 || e === 'aceptado') return 'aceptado';
  if (r.codigo === 4 || e.includes('condicional')) return 'aceptado_condicional';
  if (r.codigo === 2 || e.includes('rechaz')) return 'rechazado';
  return 'en_proceso';
}

async function guardar(c: Cliente, id: number, estado: EstadoEnvioEcf, mensajes: MensajeDgii[], extra: { track?: string; enviado?: boolean; intentos?: number; espera?: number; usada?: boolean | null } = {}) {
  await ej(`UPDATE finanzas.ecf_envios SET estado = :estado, mensajes = :m::jsonb, track_id = coalesce(:track, track_id), intentos = coalesce(:intentos, intentos),
      enviado_en = CASE WHEN :enviado THEN coalesce(enviado_en, now()) ELSE enviado_en END,
      respondido_en = CASE WHEN :estado IN ('aceptado', 'aceptado_condicional', 'rechazado') THEN now() ELSE respondido_en END,
      secuencia_utilizada = coalesce(:usada::boolean, secuencia_utilizada), proximo_intento = now() + make_interval(mins => :espera) WHERE id = :id`,
  { id, estado, m: JSON.stringify(mensajes.filter((x) => x.valor.trim()).slice(0, 50)), track: extra.track ?? null, intentos: extra.intentos ?? null, enviado: !!extra.enviado, espera: extra.espera ?? 1, usada: extra.usada ?? null }, c);
}

type Fila = { estado: EstadoEnvioEcf; ambiente: 'pruebas' | 'certificacion' | 'produccion'; resumen: boolean; xml: string; xml_resumen: string | null; track_id: string | null; encf: string; intentos: number };

/**
 * Envía (o consulta, si ya tiene TrackId) un e-CF de la cola. Devuelve el estado nuevo. Dos pasos (investigación DGII, punto 3):
 *   1. se marca «enviando» (`envio_intentado_en`) y se aparta la fila 5 minutos, en su propia transacción (queda guardado
 *      aunque el proceso se caiga a mitad del envío);
 *   2. se habla con la DGII con la fila bloqueada (flu-2 / H2: «Anular» no la saca de la cola mientras tanto). Si un intento
 *      anterior se cortó sin TrackId, primero se pregunta a la DGII si ese e-NCF ya llegó, para no enviarlo dos veces.
 */
export async function procesarEnvio(id: number): Promise<EstadoEnvioEcf> {
  const antes = await tx(async (c) => {
    const y = await uno<{ estado: EstadoEnvioEcf; track: string | null; previo: string | null }>(`SELECT estado, track_id AS track, envio_intentado_en::text AS previo
      FROM finanzas.ecf_envios WHERE id = :id FOR UPDATE SKIP LOCKED`, { id }, c);
    if (!y || ['aceptado', 'aceptado_condicional', 'rechazado', 'anulado'].includes(y.estado)) return y ? { fin: y.estado } : null;
    if (!y.track) await ej(`UPDATE finanzas.ecf_envios SET envio_intentado_en = now(), proximo_intento = now() + interval '5 minutes' WHERE id = :id`, { id }, c);
    return { fin: null, previo: y.previo };
  });
  if (!antes) return 'en_proceso'; // otro proceso lo está enviando ahora
  if (antes.fin) return antes.fin;
  return tx(async (c) => {
    const x = await uno<Fila>(`SELECT estado, ambiente, resumen, xml, xml_resumen, track_id, encf, intentos FROM finanzas.ecf_envios WHERE id = :id FOR UPDATE SKIP LOCKED`, { id }, c);
    if (!x) return 'en_proceso';
    if (['aceptado', 'aceptado_condicional', 'rechazado', 'anulado'].includes(x.estado)) return x.estado;
    return enviarFila(c, id, x, true, !!antes.previo);
  });
}

/** ¿Llegó ya este e-NCF a la DGII? (TrackId por e-NCF). Si llegó, se guarda su TrackId y se sigue por la consulta. */
export async function trackPorEncf(c: Cliente, id: number, encf: string, ambiente: Fila['ambiente'], token: string): Promise<string | null> {
  const a = await ajustesEcf(), t = (await consultarTrackIdsDgii(a.urls.base, ambiente, token, a.rnc, encf))[0] ?? null;
  if (t) await ej(`UPDATE finanzas.ecf_envios SET track_id = :t, enviado_en = coalesce(enviado_en, now()), estado = 'en_proceso' WHERE id = :id`, { t, id }, c);
  return t;
}

async function enviarFila(c: Cliente, id: number, x: Fila, otraVez: boolean, cortado = false): Promise<EstadoEnvioEcf> {
  const a = await ajustesEcf(), intentos = x.intentos + 1;
  try {
    const token = await tokenDgii(a.urls.base, x.ambiente);
    // Un intento anterior se cortó sin TrackId: si la DGII ya lo tiene, se sigue con ese TrackId (no se reenvía)
    if (!x.track_id && cortado && !x.resumen) {
      const t = await trackPorEncf(c, id, x.encf, x.ambiente, token);
      if (t) x = { ...x, track_id: t };
    }
    if (x.track_id) {
      const r = await consultarTrackDgii(a.urls.base, x.ambiente, token, x.track_id), est = estadoDe(r);
      await guardar(c, id, est, r.mensajes, { intentos, espera: est === 'en_proceso' ? Math.min(30, intentos) : 1, usada: r.secuenciaUtilizada });
      return est;
    }
    const nombre = nombreXml(a.rnc, x.encf);
    if (x.resumen && x.xml_resumen) {
      const r = await enviarRfceDgii(a.urls.fc, x.ambiente, token, x.xml_resumen, nombre), est = estadoDe(r);
      await guardar(c, id, est === 'en_proceso' ? 'error' : est, r.mensajes, { enviado: true, intentos, espera: espera(intentos), usada: r.secuenciaUtilizada });
      return est;
    }
    const r = await enviarEcfDgii(a.urls.base, x.ambiente, token, x.xml, nombre);
    if (!r.trackId) { await guardar(c, id, 'rechazado', r.mensajes.length ? r.mensajes : [{ codigo: '', valor: 'La DGII no devolvió el TrackId.' }], { enviado: true, intentos }); return 'rechazado'; }
    await guardar(c, id, 'en_proceso', r.mensajes, { track: r.trackId, enviado: true, intentos, espera: 1 });
    return 'en_proceso';
  } catch (e) {
    const crudo = (e as Error).message || 'Error de conexión';
    // Token vencido o de otra sesión de la DGII: se pide uno nuevo y se reintenta en el acto (una vez)
    if (/401/.test(crudo)) { olvidarToken(a.urls.base, x.ambiente); if (otraVez) return enviarFila(c, id, x, false, cortado); }
    const m = /fetch failed|ECONNREFUSED|ENOTFOUND|EAI_AGAIN|ETIMEDOUT|aborted|timeout/i.test(crudo) ? 'Sin conexión con la DGII (internet o el servicio de la DGII caído): se reintenta solo.' : crudo;
    await guardar(c, id, x.track_id ? 'en_proceso' : 'error', [{ codigo: 'conexion', valor: m.slice(0, 300) }], { intentos, espera: espera(intentos) });
    return x.track_id ? 'en_proceso' : 'error';
  }
}

let corriendo = false;
/** Revisa la cola: lo pendiente o con error que ya toca, y lo que espera respuesta de la DGII (cada minuto). */
export async function procesarCola(max = 20): Promise<number> {
  if (corriendo) return 0;
  corriendo = true;
  try {
    const ids = await sel<{ id: number }>(`SELECT id::int AS id FROM finanzas.ecf_envios WHERE estado IN ('pendiente', 'en_proceso', 'error') AND proximo_intento <= now()
      ORDER BY proximo_intento, id LIMIT ${Math.max(1, Math.min(100, max))}`);
    for (const { id } of ids) await procesarEnvio(id);
    return ids.length + (await procesarColaAnecf()); // flu-2 / H2: y los ANECF pendientes
  } finally { corriendo = false; }
}

/** Tras emitir: intenta enviar ya (sin hacer esperar a quien factura). */
export function enviarPronto(docId: number) {
  setTimeout(() => void uno<{ id: number }>(`SELECT id::int AS id FROM finanzas.ecf_envios WHERE documento_id = :docId`, { docId })
    .then((r) => (r ? procesarEnvio(r.id) : null)).catch(() => undefined), 50);
}
