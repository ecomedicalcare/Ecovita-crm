import type { DatosRecordatorio, FacturaEmpresa, KpiDinero } from '@ecovita/shared';
import { COBRO_DEF, redondear2 } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { permitir } from '@/lib/limites';
import { ej, sel, uno } from '@/lib/pg';
import { cfgTexto } from '../acceso/config';
import type { Peticion } from '../acceso/registro';
import { correo } from '../agenda/avisos/canales';
import { registrarLog } from '../perfil/registro';
import type { Quien } from './acceso';
import { permisosFin } from './finanzas';

/**
 * Facturas, cobros y recordatorio de cobro de una empresa (empresas-6, plan-empresas §7). Las facturas son las de Ventas
 * del contacto de la empresa; el cobro, el recibo y el e-CF siguen en Ventas, y el estado de cuenta es el de Contactos. Aquí
 * se suman los indicadores de dinero (plan §4) y se manda el recordatorio con el saldo abierto.
 */
const HOY = `(now() AT TIME ZONE 'America/Santo_Domingo')::date`;
const VIVAS = `d.tipo = 'factura' AND d.deleted_at IS NULL AND d.estado NOT IN ('borrador', 'anulada', 'aceptada')`;

export async function facturasEmpresa(contacto: number): Promise<FacturaEmpresa[]> {
  return sel<FacturaEmpresa>(`SELECT d.id::int, coalesce(d.numero, '') AS numero, coalesce(d.ncf, '') AS ncf, to_char(d.fecha, 'YYYY-MM-DD') AS fecha,
      to_char(d.vence, 'YYYY-MM-DD') AS vence, d.moneda, d.total::float AS total, d.pagado::float AS pagado,
      CASE WHEN d.estado IN ('borrador', 'anulada') THEN 0 ELSE greatest(d.total - d.acreditado - d.pagado, 0) END::float AS saldo,
      CASE WHEN d.estado = 'borrador' THEN 'borrador' WHEN d.estado = 'anulada' THEN 'anulada' WHEN d.estado = 'pagada' THEN 'pagada'
           WHEN d.vence < ${HOY} THEN 'vencida' WHEN d.estado = 'parcial' THEN 'parcial' ELSE 'por_cobrar' END AS estado,
      (SELECT count(*)::int FROM ocupacional.jornada_empleados x WHERE x.factura_id = d.id) AS empleados
    FROM ventas.documentos d WHERE d.contacto_id = :c AND d.tipo = 'factura' AND d.deleted_at IS NULL
   ORDER BY (d.estado = 'borrador') DESC, d.fecha DESC, d.id DESC LIMIT 100`, { c: contacto });
}

export async function kpiDinero(contacto: number): Promise<KpiDinero> {
  const k = await uno<Omit<KpiDinero, 'tramos' | 'ticket_empleado'> & { emp: number; pv: number; a: number; b: number; c: number }>(`SELECT
      coalesce(sum(d.total) FILTER (WHERE date_trunc('year', d.fecha) = date_trunc('year', ${HOY})), 0)::float AS facturado_anio,
      coalesce(sum(d.total) FILTER (WHERE date_trunc('month', d.fecha) = date_trunc('month', ${HOY})), 0)::float AS facturado_mes,
      coalesce(sum(d.total - d.acreditado - d.pagado), 0)::float AS por_cobrar,
      coalesce(sum(d.total - d.acreditado - d.pagado) FILTER (WHERE coalesce(d.vence, d.fecha) >= ${HOY}), 0)::float AS pv,
      coalesce(sum(d.total - d.acreditado - d.pagado) FILTER (WHERE ${HOY} - coalesce(d.vence, d.fecha) BETWEEN 1 AND 30), 0)::float AS a,
      coalesce(sum(d.total - d.acreditado - d.pagado) FILTER (WHERE ${HOY} - coalesce(d.vence, d.fecha) BETWEEN 31 AND 60), 0)::float AS b,
      coalesce(sum(d.total - d.acreditado - d.pagado) FILTER (WHERE ${HOY} - coalesce(d.vence, d.fecha) > 60), 0)::float AS c,
      (SELECT coalesce(sum(o.monto), 0) FROM ventas.cobros o JOIN ventas.documentos y ON y.id = o.documento_id
        WHERE y.contacto_id = :c AND o.anulado_en IS NULL AND y.estado <> 'anulada' AND y.deleted_at IS NULL
          AND date_trunc('year', o.fecha AT TIME ZONE 'America/Santo_Domingo') = date_trunc('year', ${HOY}))::float AS cobrado_anio,
      (SELECT count(*) FROM ocupacional.jornada_empleados x JOIN ventas.documentos y ON y.id = x.factura_id
        WHERE y.contacto_id = :c AND y.deleted_at IS NULL AND y.estado NOT IN ('borrador', 'anulada') AND date_trunc('year', y.fecha) = date_trunc('year', ${HOY}))::int AS emp
    FROM ventas.documentos d WHERE d.contacto_id = :c AND ${VIVAS}`, { c: contacto });
  const r = (n = 0) => redondear2(n);
  return { facturado_anio: r(k?.facturado_anio), facturado_mes: r(k?.facturado_mes), cobrado_anio: r(k?.cobrado_anio), por_cobrar: r(k?.por_cobrar),
    tramos: { por_vencer: r(k?.pv), d0_30: r(k?.a), d31_60: r(k?.b), d60: r(k?.c) },
    ticket_empleado: k?.emp ? r(k.facturado_anio / k.emp) : null };
}

export const KPI_VACIO: KpiDinero = { facturado_anio: 0, facturado_mes: 0, cobrado_anio: 0, por_cobrar: 0, tramos: { por_vencer: 0, d0_30: 0, d31_60: 0, d60: 0 }, ticket_empleado: null };

const dinero = (n: number) => `RD$ ${n.toLocaleString('es-DO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const dmy = (f: string | null) => (f ? f.split('-').reverse().join('/') : '—');
const esc = (t: string) => t.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

/** Recordatorio de cobro por correo con las facturas abiertas; 30 por persona y hora (como el envío de facturas). */
export async function recordatorioCobro(q: Quien, empresa: number, d: DatosRecordatorio, p: Peticion) {
  if (!permisosFin(q).recordar) throw new HttpError(403, 'Para enviar recordatorios de cobro necesitas ver facturas.', 'sin_permiso');
  const k = await uno<{ id: number; nombre: string }>(`SELECT c.id::int, e.nombre FROM ocupacional.empresas e JOIN finanzas.contactos c ON c.empresa_id = e.id AND c.deleted_at IS NULL
    WHERE e.id = :e AND e.deleted_at IS NULL`, { e: empresa });
  if (!k) throw new HttpError(404, 'Esta empresa todavía no tiene facturas.', 'no_encontrado');
  const abiertas = (await facturasEmpresa(k.id)).filter((f) => f.saldo > 0.004 && f.estado !== 'borrador');
  if (!abiertas.length) throw new HttpError(422, 'La empresa no tiene saldo pendiente: no hay nada que recordar.', 'sin_saldo');
  if (!(await permitir(`recordatorio_cobro:${q.uid}`, 30, 3600))) throw new HttpError(429, 'Enviaste 30 correos en la última hora. Espera un poco antes de seguir.', 'limite');
  const saldo = redondear2(abiertas.reduce((a, f) => a + f.saldo, 0)), vencido = redondear2(abiertas.filter((f) => f.estado === 'vencida').reduce((a, f) => a + f.saldo, 0));
  const detalle = ['Facturas pendientes:', ...abiertas.map((f) => `• ${f.ncf || f.numero} del ${dmy(f.fecha)} · vence ${dmy(f.vence)} · saldo ${dinero(f.saldo)}`)].join('\n');
  const v: Record<string, string> = { '{empresa}': k.nombre, '{saldo}': dinero(saldo), '{vencido}': dinero(vencido), '{detalle}': detalle,
    '{centro}': await cfgTexto('clinic_name', 'Ecognia'), '{telefono_centro}': await cfgTexto('clinic_phone', '') };
  const render = (t: string) => Object.entries(v).reduce((x, [a, b]) => x.replaceAll(a, b), t).trim();
  const asunto = render(d.asunto || COBRO_DEF.asunto), texto = render(d.cuerpo || COBRO_DEF.cuerpo);
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.55;color:#0f172a;max-width:560px">${esc(texto).replace(/\n/g, '<br>')}</div>`;
  const r = await correo(d.destino, k.nombre, asunto, html, texto);
  if (!r.ok) throw new HttpError(422, `No se pudo enviar el correo: ${r.error ?? 'error'}`, 'envio');
  await ej('UPDATE ocupacional.empresas SET cobro_recordado_en = now() WHERE id = :e', { e: empresa });
  await registrarLog(q.uid, 'recordatorio_cobro', 'empresas', `Envió el recordatorio de cobro (${dinero(saldo)} pendiente) a ${d.destino}`, p, { referencia: empresa });
  return { msg: `Recordatorio enviado a ${d.destino}.` };
}
