import { exigirCobro, ordenDe } from '../../clinico/barrera';
import type { Peticion } from '../../acceso/registro';
import { e164 } from '../../agenda/avisos/canales';
import { sel } from '@/lib/pg';
import { err, exigir, log, puede, s, type Entrada, type Quien } from '../comun';
import { firmados } from './datos';
import { entregar } from './enviar';

/**
 * pacs-e1 (PAC-17): sin la API de WhatsApp, el envío solo abre wa.me con el mensaje listo; eso no prueba que se mandó.
 * Cuando quien envía responde «Sí, lo envié», esta acción registra la entrega (y el estudio pasa a «entregado»).
 */
export async function whatsappEnviado(q: Quien, i: Entrada, p: Peticion) {
  exigir(puede(q, 'puede_informar_pacs'), 'No tienes permiso para enviar informes.');
  const ids = [...new Set((Array.isArray(i.estudios) ? i.estudios : []).map(Number).filter((x) => x > 0))].slice(0, 12);
  const tel = e164(s(i.telefono).trim());
  if (!ids.length || !tel) throw err('Faltan los estudios o el teléfono del envío.');
  const est = await firmados('pe.id = ANY(:ids::bigint[])', { ids });
  if (est.length !== ids.length) throw err('Solo se entregan estudios con el informe firmado.', 409, 'sin_firmar');
  if (new Set(est.map((e) => e.pid)).size > 1) throw err('Los estudios de un envío deben ser del mismo paciente.');
  for (const x of ids) await exigirCobro(q, await ordenDe('pacs', x), 'entregar', 'El informe', p);
  // PAC-21: solo se confirma lo que se abrió en WhatsApp (a ese teléfono, en las últimas 24 h) y una sola vez
  const abierto = await sel<{ n: number }>(`SELECT 1 AS n FROM sistema.auditoria WHERE accion = 'pacs_envio_whatsapp' AND referencia_id = :e
      AND creado_en > now() - interval '24 hours' AND descripcion LIKE :d LIMIT 1`, { e: ids[0], d: `%a ${tel}: abierto en WhatsApp%` });
  if (!abierto.length) throw err('No hay un envío por WhatsApp abierto a ese teléfono para confirmar. Vuelve a enviarlo.', 409, 'sin_envio');
  const ya = await sel<{ e: number }>(`SELECT DISTINCT estudio_id::int AS e FROM pacs.entregas WHERE estudio_id = ANY(:ids::bigint[]) AND metodo = 'whatsapp'
      AND destino = :t AND creado_en > now() - interval '24 hours'`, { ids, t: tel });
  if (ya.length === ids.length) return { ok: true, msg: 'La entrega por WhatsApp ya estaba registrada.' };
  await entregar(q, ids, 'whatsapp', tel);
  for (const e of ids) await log(q, 'pacs_envio_whatsapp', `Confirmado: el informe ${est.map((x) => x.numero).join(', ')} se envió por WhatsApp a ${tel}`, p, e);
  return { ok: true, msg: 'Entrega por WhatsApp registrada.' };
}
