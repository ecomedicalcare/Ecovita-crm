import { permitir } from '@/lib/limites';
import { ej, sel, uno } from '@/lib/pg';
import { cfgTexto } from '../acceso/config';
import type { Peticion } from '../acceso/registro';
import { correo } from '../agenda/avisos/canales';
import { registrarLog } from '../perfil/registro';
import { err, exigir, type Quien } from '../ventas/comun';
import { detalleLote } from './lotes';

/**
 * fin-9e · cierre de Seguros (docs/plan-seguros-ars.md §9).
 * - Antigüedad por ARS: lo que debe cada una en tramos de 0–30, 31–60, 61–90 y más de 90 días. Cuenta los reclamos que aún no
 *   se le reclamaron (desde la fecha del servicio) y los lotes emitidos o enviados que no ha pagado (desde la fecha del lote).
 * - Envío del lote por correo (Carlos, 28-nov: «Factura + relación»): la factura en PDF (la arma la web) y la relación por
 *   paciente en el cuerpo y como CSV adjunto, al correo de la ARS. Queda en la bitácora y en ventas.envios; el lote pasa a «enviado».
 */
export type TramoArs = { ars_id: number; ars: string; por_reclamar: number; reclamado: number; t0: number; t30: number; t60: number; t90: number; total: number };

export async function antiguedad(q: Quien): Promise<TramoArs[]> {
  exigir(q, 'puede_ver_facturas', 'No tienes permiso para ver lo que deben las ARS.');
  return sel<TramoArs>(`WITH d AS (
      SELECT r.ars_id, r.monto::numeric AS m, (current_date - r.fecha_servicio) AS dias, 'por_reclamar' AS k FROM finanzas.ars_reclamos r WHERE r.estado = 'por_reclamar'
      UNION ALL
      SELECT l.ars_id, (l.monto - l.pagado - l.glosado)::numeric, (current_date - l.creado_en::date), 'reclamado' FROM finanzas.ars_lotes l WHERE l.estado IN ('emitido', 'enviado'))
    SELECT a.id::int AS ars_id, a.nombre AS ars,
      coalesce(sum(m) FILTER (WHERE k = 'por_reclamar'), 0)::float AS por_reclamar, coalesce(sum(m) FILTER (WHERE k = 'reclamado'), 0)::float AS reclamado,
      coalesce(sum(m) FILTER (WHERE dias <= 30), 0)::float AS t0, coalesce(sum(m) FILTER (WHERE dias BETWEEN 31 AND 60), 0)::float AS t30,
      coalesce(sum(m) FILTER (WHERE dias BETWEEN 61 AND 90), 0)::float AS t60, coalesce(sum(m) FILTER (WHERE dias > 90), 0)::float AS t90, coalesce(sum(m), 0)::float AS total
    FROM d JOIN finanzas.ars a ON a.id = d.ars_id GROUP BY a.id, a.nombre HAVING sum(m) > 0 ORDER BY sum(m) DESC`);
}

const esc = (t: string) => t.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const rd = (n: number) => `RD$ ${n.toLocaleString('es-DO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const csv = (v: unknown) => { const t = String(v ?? ''); return /[",;\n]/.test(t) || /^[=+\-@]/.test(t) ? `"${(/^[=+\-@]/.test(t) ? `'${t}` : t).replace(/"/g, '""')}"` : t; };

export async function enviarLote(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(q, 'puede_crear_facturas', 'No tienes permiso para enviar la reclamación.');
  const id = Number(i.lote_id) || 0;
  const l = await uno<{ numero: string; estado: string; desde: string; hasta: string; monto: number; ars: string; correo: string | null; documento_id: number; factura: string; ncf: string }>(`SELECT l.numero, l.estado,
      l.desde::text AS desde, l.hasta::text AS hasta, l.monto::float AS monto, a.nombre AS ars, a.correo, l.documento_id::int AS documento_id, coalesce(d.numero, '') AS factura, coalesce(d.ncf, '') AS ncf
    FROM finanzas.ars_lotes l JOIN finanzas.ars a ON a.id = l.ars_id LEFT JOIN ventas.documentos d ON d.id = l.documento_id WHERE l.id = :id`, { id });
  if (!l) throw err('Lote no encontrado.', 404, 'no_encontrado');
  if (l.estado === 'anulado') throw err('El lote está anulado: no se envía.', 409, 'estado');
  const destino = String(i.destino ?? '').trim() || l.correo || '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(destino)) throw err(String(i.destino ?? '').trim() || l.correo ? 'Correo inválido.' : `${l.ars} no tiene correo: escríbelo o complétalo en su ficha.`, 422, 'validacion');
  if (!(await permitir(`envio_venta:${q.uid}`, 30, 3600))) throw err('Enviaste 30 correos en la última hora. Espera un poco antes de seguir.', 429, 'limite');
  const filas = await detalleLote(q, { lote: id }), centro = await cfgTexto('clinic_name', 'ECOMEDICC'), tel = await cfgTexto('clinic_phone', '');
  const pdf = String(i.pdf ?? ''), b = /^[A-Za-z0-9+/=]+$/.test(pdf) ? Buffer.from(pdf, 'base64') : null;
  const conPdf = !!b && b.length > 100 && b.length < 8_000_000 && b.subarray(0, 5).toString() === '%PDF-';
  const fecha = (s: string) => s.split('-').reverse().join('/');
  const intro = `Hola, equipo de ${l.ars}:\n\nLes enviamos la reclamación ${l.numero} por los servicios del ${fecha(l.desde)} al ${fecha(l.hasta)}: ${filas.length} paciente(s) por ${rd(l.monto)}, `
    + `factura ${l.factura}${l.ncf ? ` (NCF ${l.ncf})` : ''}. Adjuntamos ${conPdf ? 'la factura en PDF y ' : ''}la relación por paciente (CSV).`;
  const txt = `${intro}\n\n${filas.map((f) => `${fecha(f.fecha)} · ${f.paciente} · ${f.estudio} · aut. ${f.autorizacion || '—'} · ${rd(f.monto)}`).join('\n')}\n\nGracias.\n${centro}${tel ? `\n${tel}` : ''}`;
  const td = 'padding:6px 8px;border-bottom:1px solid #e2e8f0;text-align:left';
  const html = `<div style="font-family:Arial,sans-serif;font-size:14px;line-height:1.5;color:#0f172a;max-width:720px"><div style="height:5px;background:#1e3a8a;border-radius:3px;margin-bottom:14px"></div>`
    + `<p>${esc(intro).replace(/\n/g, '<br>')}</p><table style="border-collapse:collapse;width:100%;font-size:13px"><thead><tr>${['Fecha', 'Paciente', 'Afiliado', 'Autorización', 'Estudio', 'Monto'].map((h) => `<th style="${td};background:#f1f5f9">${h}</th>`).join('')}</tr></thead><tbody>`
    + filas.map((f) => `<tr><td style="${td}">${fecha(f.fecha)}</td><td style="${td}">${esc(f.paciente)}</td><td style="${td}">${esc(f.afiliado || '—')}</td><td style="${td}">${esc(f.autorizacion || '—')}</td><td style="${td}">${esc(f.estudio)}</td><td style="${td};text-align:right">${rd(f.monto)}</td></tr>`).join('')
    + `<tr><td colspan="5" style="${td};font-weight:bold">Total</td><td style="${td};text-align:right;font-weight:bold">${rd(l.monto)}</td></tr></tbody></table><p>Gracias.<br>${esc(centro)}${tel ? `<br>${esc(tel)}` : ''}</p></div>`;
  const rel = '﻿' + [['Fecha', 'Paciente', 'Afiliado', 'Autorizacion', 'Estudio', 'Monto'], ...filas.map((f) => [f.fecha, f.paciente, f.afiliado, f.autorizacion, f.estudio, f.monto.toFixed(2)])].map((r) => r.map(csv).join(',')).join('\r\n');
  const adj = [{ filename: `${l.numero}-relacion.csv`, content: Buffer.from(rel, 'utf8'), contentType: 'text/csv' }];
  if (conPdf) adj.unshift({ filename: `${l.factura || l.numero}.pdf`, content: b!, contentType: 'application/pdf' });
  const x = await correo(destino, l.ars, `Reclamación ${l.numero} — ${centro}`, html, txt, adj);
  await ej(`INSERT INTO ventas.envios (documento_id, canal, destino, ok, detalle, creado_por) VALUES (:d, 'email', :dest, :ok, :det, :u)`,
    { d: l.documento_id, dest: destino, ok: x.ok, det: x.ok ? `Lote ${l.numero}: ${adj.length > 1 ? 'factura PDF y ' : ''}relación CSV` : (x.error ?? 'error'), u: q.uid });
  if (!x.ok) throw err(`No se pudo enviar el correo: ${x.error ?? 'error'}`, 422, 'envio');
  await ej(`UPDATE finanzas.ars_lotes SET estado = 'enviado' WHERE id = :id AND estado = 'emitido'`, { id });
  await registrarLog(q.uid, 'enviar_lote_ars', 'finanzas', `Envió la reclamación ${l.numero} (${filas.length} pacientes) a ${l.ars} por correo a ${destino}`, p, { referencia: id });
  return { mensaje: `Reclamación ${l.numero} enviada a ${destino}${adj.length > 1 ? ' con la factura y la relación.' : ' con la relación (sin el PDF de la factura).'}` };
}
