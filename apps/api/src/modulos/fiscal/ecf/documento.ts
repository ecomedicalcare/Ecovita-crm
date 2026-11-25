import type { EnvioEcf } from '@ecovita/shared';
import { uno } from '@/lib/pg';
import type { Peticion } from '../../acceso/registro';
import { registrarLog } from '../../perfil/registro';
import { err, exigir, type Quien } from '../../ventas/comun';
import { procesarEnvio } from './envio';

/**
 * El e-CF de un documento de Ventas (fin-5c1): su estado en la DGII para la vista, «Enviar ahora / Consultar» (no espera
 * al próximo minuto de la cola) y la descarga del XML firmado, que queda en la bitácora.
 */
export async function envioDe(docId: number): Promise<EnvioEcf | null> {
  return (await uno<EnvioEcf>(`SELECT id::int AS id, encf, tipo, ambiente, estado, resumen, coalesce(track_id, '') AS track_id, codigo_seguridad, fecha_firma, mensajes,
      intentos, enviado_en::text AS enviado_en, respondido_en::text AS respondido_en FROM finanzas.ecf_envios WHERE documento_id = :docId`, { docId })) ?? null;
}

export async function enviarEcfAhora(q: Quien, docId: number, p: Peticion) {
  exigir(q, 'puede_crear_facturas', 'No tienes permiso para enviar comprobantes a la DGII.');
  const e = await envioDe(docId);
  if (!e) throw err('Este documento no tiene e-CF.', 404, 'no_encontrado');
  if (['aceptado', 'aceptado_condicional', 'rechazado'].includes(e.estado)) return { mensaje: 'La DGII ya respondió: no hay nada más que enviar.' };
  const estado = await procesarEnvio(e.id);
  await registrarLog(q.uid, 'ecf_enviar', 'ventas', `Envió / consultó el e-CF ${e.encf} en la DGII: ${estado}`, p, { referencia: docId });
  const t: Record<string, string> = { aceptado: 'La DGII aceptó el e-CF.', aceptado_condicional: 'La DGII lo aceptó con observaciones: revísalas.', rechazado: 'La DGII rechazó el e-CF: mira el motivo.',
    en_proceso: 'La DGII lo recibió y lo está procesando: se consulta solo en un minuto.', error: 'No se pudo conectar con la DGII: se reintenta solo.', pendiente: 'Sigue en cola.' };
  return { mensaje: t[estado] ?? 'Listo.', estado };
}

export async function xmlEcfDoc(q: Quien, docId: number, p: Peticion): Promise<Response> {
  exigir(q, 'puede_ver_facturas', 'No tienes permiso para ver las facturas.');
  const x = await uno<{ xml: string; encf: string; rnc: string }>(`SELECT e.xml, e.encf, coalesce((SELECT valor FROM sistema.configuracion WHERE clave = 'clinic_rnc'), '') AS rnc
    FROM finanzas.ecf_envios e WHERE e.documento_id = :docId`, { docId });
  if (!x) throw err('Este documento no tiene e-CF.', 404, 'no_encontrado');
  await registrarLog(q.uid, 'exportar_xml_ecf', 'ventas', `Descargó el XML firmado del e-CF ${x.encf}`, p, { referencia: docId });
  return new Response(x.xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Content-Disposition': `attachment; filename="${x.rnc.replace(/\D/g, '')}${x.encf}.xml"`, 'Cache-Control': 'no-store, private' } });
}
