import { fechaFirmaEcf, type MensajeDgii } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { ej, sel, tx, uno, type Cliente } from '@/lib/pg';
import { ajustesEcf } from './estado';
import { enviarAnecfDgii } from './dgii';
import { firmarXml } from './firma';
import { certificadoActual, olvidarToken, tokenDgii } from './token';
import { trackPorEncf } from './envio';

/**
 * ANECF (flu-2 / H2, fin-5c2): los e-NCF que nunca llegaron a la DGII y se anularon (una factura anulada antes de enviarse,
 * o un rango anulado a mano en Comprobantes) se informan a la DGII con el formato ANECF (XSD anecf.xsd v1.0): un envío por
 * cada rango de `finanzas.ncf_anulados`. Va en la misma cola que el e-CF: si falla la conexión se reintenta solo (1, 2, 4… 60
 * min). Los de papel (serie B) no van aquí: solo al formato 608.
 */
const espera = (n: number) => Math.min(60, 2 ** Math.max(0, n - 1));
const numero = (encf: string) => Number(encf.slice(3));

/** XML del ANECF de un rango de e-NCF del mismo tipo. */
export function xmlAnecf(rnc: string, desde: string, hasta: string, fecha: Date): string {
  const tipo = desde.slice(1, 3), cantidad = numero(hasta) - numero(desde) + 1;
  return `<?xml version="1.0" encoding="utf-8"?><ANECF><Encabezado><Version>1.0</Version><RncEmisor>${rnc.replace(/\D/g, '')}</RncEmisor>`
    + `<CantidadeNCFAnulados>${cantidad}</CantidadeNCFAnulados><FechaHoraAnulacioneNCF>${fechaFirmaEcf(fecha)}</FechaHoraAnulacioneNCF></Encabezado>`
    + `<DetalleAnulacion><Anulacion><NoLinea>1</NoLinea><TipoeCF>${tipo}</TipoeCF><TablaRangoSecuenciasAnuladaseNCF><Secuencias>`
    + `<SecuenciaeNCFDesde>${desde}</SecuenciaeNCFDesde><SecuenciaeNCFHasta>${hasta}</SecuenciaeNCFHasta></Secuencias></TablaRangoSecuenciasAnuladaseNCF>`
    + `<CantidadeNCFAnulados>${cantidad}</CantidadeNCFAnulados></Anulacion></DetalleAnulacion></ANECF>`;
}

/** Columnas para el INSERT en `ncf_anulados`: los e-NCF (serie E) quedan listos para su ANECF; los de papel, no. */
export const ANECF_INSERT = { cols: 'anecf_estado, anecf_proximo', vals: `CASE WHEN upper(left(:ncf_anecf, 1)) = 'E' THEN 'pendiente' END, now()` };

/**
 * flu-2 / H2: antes de anular un documento con e-NCF. Si su e-CF no salió todavía, sale de la cola («anulado») y el e-NCF
 * va al ANECF; si ya se envió (o se está enviando), no se anula: se corrige con una nota de crédito (E34).
 */
export async function sacarDeCola(c: Cliente, docId: number): Promise<'sin_ecf' | 'sacado' | 'rechazado'> {
  type E = { id: number; estado: string; enviado: boolean; encf: string; ambiente: 'pruebas' | 'certificacion' | 'produccion'; intento: boolean; reciente: boolean };
  let x: E | undefined;
  try {
    x = await uno<E>(`SELECT id::int AS id, estado, encf, ambiente, (enviado_en IS NOT NULL OR track_id IS NOT NULL) AS enviado,
        envio_intentado_en IS NOT NULL AS intento, coalesce(envio_intentado_en > now() - interval '5 minutes', false) AS reciente
      FROM finanzas.ecf_envios WHERE documento_id = :docId FOR UPDATE NOWAIT`, { docId }, c);
  } catch (e) {
    if ((e as { code?: string }).code === '55P03') throw new HttpError(409, 'Este e-CF se está enviando a la DGII en este momento: espera unos segundos y vuelve a intentarlo.', 'ecf_enviando');
    throw e;
  }
  if (!x) return 'sin_ecf';
  if (x.estado === 'rechazado') return 'rechazado'; // la DGII no lo aceptó: no es un comprobante válido; su e-NCF va al ANECF
  const ya = () => new HttpError(409, 'Este e-CF ya se envió a la DGII: no se puede anular. Corrígelo con una nota de crédito (E34).', 'ecf_enviado');
  if (x.enviado || ['aceptado', 'aceptado_condicional', 'en_proceso'].includes(x.estado)) throw ya();
  // Investigación DGII, punto 3: un intento de envío sin TrackId pudo llegar. Antes de anular se le pregunta a la DGII.
  if (x.intento) {
    if (x.reciente) throw new HttpError(409, 'Este e-CF se intentó enviar hace menos de 5 minutos: espera la respuesta de la DGII y vuelve a intentarlo.', 'ecf_enviando');
    let llego: string | null;
    try { llego = await trackPorEncf(c, x.id, x.encf, x.ambiente, await tokenDgii((await ajustesEcf()).urls.base, x.ambiente)); }
    catch { throw new HttpError(409, 'No se pudo confirmar con la DGII si este e-CF llegó (sin conexión): vuelve a intentarlo en unos minutos.', 'ecf_sin_confirmar'); }
    if (llego) throw ya();
  }
  await ej(`UPDATE finanzas.ecf_envios SET estado = 'anulado', mensajes = '[{"codigo":"","valor":"Anulado antes de enviarse: su e-NCF va a la DGII en un ANECF."}]'::jsonb
    WHERE id = :id`, { id: x.id }, c);
  return 'sacado';
}

type Fila = { desde: string; hasta: string; xml: string | null; intentos: number; ambiente: string | null };

/** Envía el ANECF de un rango (bloqueado mientras se envía: dos procesos no lo mandan dos veces). */
export async function procesarAnecf(id: number): Promise<string> {
  return tx(async (c) => {
    const x = await uno<Fila>(`SELECT desde_ncf AS desde, hasta_ncf AS hasta, anecf_xml AS xml, anecf_intentos AS intentos, anecf_ambiente AS ambiente FROM finanzas.ncf_anulados
      WHERE id = :id AND anecf_estado IN ('pendiente', 'error') AND deleted_at IS NULL FOR UPDATE SKIP LOCKED`, { id }, c);
    if (!x) return 'ocupado';
    const a = await ajustesEcf(), amb = (x.ambiente ?? a.ambiente) as typeof a.ambiente, intentos = x.intentos + 1;
    const guardar = (estado: string, m: MensajeDgii[], extra = '') => ej(`UPDATE finanzas.ncf_anulados SET anecf_estado = :estado, anecf_mensajes = :m::jsonb, anecf_intentos = :n,
        anecf_proximo = now() + make_interval(mins => :esp), anecf_ambiente = :amb${extra} WHERE id = :id`,
    { id, estado, m: JSON.stringify(m.filter((y) => y.valor.trim()).slice(0, 50)), n: intentos, esp: espera(intentos), amb }, c);
    try {
      const cert = await certificadoActual();
      const xml = x.xml ?? firmarXml(xmlAnecf(a.rnc, x.desde, x.hasta, new Date()), cert.llave, cert.certB64);
      await ej(`UPDATE finanzas.ncf_anulados SET anecf_xml = :xml WHERE id = :id`, { id, xml }, c);
      const intento = async (otraVez: boolean): Promise<string> => {
        try {
          const r = await enviarAnecfDgii(a.urls.base, amb, await tokenDgii(a.urls.base, amb, cert), xml, `${a.rnc.replace(/\D/g, '')}${x.desde}.xml`);
          const e = r.estado.toLowerCase(), est = r.codigo === 1 || e.includes('acept') ? 'aceptado' : r.codigo === 2 || e.includes('rechaz') ? 'rechazado' : 'error';
          await guardar(est, r.mensajes, ', anecf_enviado_en = now()');
          return est;
        } catch (er) {
          if (otraVez && /401/.test((er as Error).message)) { olvidarToken(a.urls.base, amb); return intento(false); }
          throw er;
        }
      };
      return await intento(true);
    } catch (e) {
      const crudo = (e as Error).message || 'Error de conexión';
      const m = /fetch failed|ECONNREFUSED|ENOTFOUND|EAI_AGAIN|ETIMEDOUT|aborted|timeout/i.test(crudo) ? 'Sin conexión con la DGII: se reintenta solo.' : crudo;
      await guardar('error', [{ codigo: 'conexion', valor: m.slice(0, 300) }]);
      return 'error';
    }
  });
}

/** Los ANECF pendientes o con error que ya toca reintentar (los llama la cola del e-CF cada minuto). */
export async function procesarColaAnecf(max = 10): Promise<number> {
  const ids = await sel<{ id: number }>(`SELECT id::int AS id FROM finanzas.ncf_anulados WHERE anecf_estado IN ('pendiente', 'error') AND deleted_at IS NULL
    AND coalesce(anecf_proximo, now()) <= now() ORDER BY anecf_proximo NULLS FIRST, id LIMIT ${Math.max(1, Math.min(50, max))}`);
  for (const { id } of ids) await procesarAnecf(id);
  return ids.length;
}
