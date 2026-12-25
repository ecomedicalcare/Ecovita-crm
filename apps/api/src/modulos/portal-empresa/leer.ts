import { limpiarAptitudDet, type PortalCertificado, type PortalDinero, type PortalEmpleados, type PortalYo } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { sel, uno } from '@/lib/pg';
import { cfgTexto } from '../acceso/config';
import type { Peticion } from '../acceso/registro';
import { KPI_VACIO, kpiDinero } from '../empresas/cobros';
import { filtrosDe, listarEmpleados } from '../empresas/empleados';
import { pdfCtx } from '../evaluaciones/pdf';
import { motivoLeer } from '../evaluaciones/valores';
import { registrarLog } from '../perfil/registro';
import type { QuienPortal } from './sesion';

/**
 * Lo que ve RR. HH. en el portal (empresas-7, plan-empresas §10): siempre de su propia empresa (la de la sesión, nunca
 * un id que venga del navegador) y sin datos clínicos (§9): estado, aptitud, restricciones y vigencia de cada empleado.
 */
type Fila = Record<string, unknown>;
const s = (x: unknown) => (x == null ? '' : String(x));

export async function yoPortal(q: QuienPortal): Promise<PortalYo> {
  const e = await uno<{ nombre: string }>(`SELECT coalesce(nullif(nombre_comercial, ''), nombre) AS nombre FROM ocupacional.empresas WHERE id = :e`, { e: q.empresa });
  const [nombre, telefono, correo] = await Promise.all([cfgTexto('clinic_name', 'Ecognia'), cfgTexto('clinic_phone', ''), cfgTexto('clinic_email', '')]);
  return { usuario: { nombre: q.nombre, correo: q.correo }, empresa: { id: q.empresa, nombre: e?.nombre ?? '' }, clinica: { nombre, telefono, correo }, vence: q.vence };
}

export async function empleadosPortal(q: QuienPortal, sp: URLSearchParams): Promise<PortalEmpleados> {
  const f = { ...filtrosDe(sp), cargo: '', riesgo: '' as const };
  const l = await listarEmpleados(q.empresa, f);
  // El certificado es el de su última evaluación firmada con la empresa, aunque ya tenga otra cita en curso.
  const ps = l.filas.map((x) => x.paciente_id);
  const firmadas = ps.length ? await sel<{ p: number; id: number }>(`SELECT DISTINCT ON (paciente_id) paciente_id::int AS p, id::int FROM clinico.evaluaciones
     WHERE empresa_id = :e AND paciente_id = ANY(:ps::bigint[]) AND estado = 'finalizado' AND deleted_at IS NULL ORDER BY paciente_id, creado_en DESC NULLS LAST, id DESC`,
    { e: q.empresa, ps }) : [];
  const cert = new Map(firmadas.map((x) => [x.p, x.id]));
  const { registrados, cobertura, aptos, restricciones, no_aptos, pendientes, vencidos, por_vencer_30, por_estado } = l.kpi;
  return {
    filas: l.filas.map((x) => ({
      id: x.id, nombre: x.nombre, documento: x.documento, cargo: x.cargo, area: x.area, activo: x.activo, estado: x.estado,
      aptitud: x.aptitud, restricciones: x.restricciones, ultima: x.ultima, vence: x.vence,
      certificado: cert.get(x.paciente_id) ?? null,
    })),
    total: l.total, porPagina: l.porPagina, areas: l.areas,
    kpi: { registrados, cobertura, aptos, restricciones, no_aptos, pendientes, vencidos, por_vencer_30, por_estado },
  };
}

/** Cotizaciones y facturas de la empresa (sin borradores ni anuladas) y su saldo; cada una abre su página pública. */
export async function dineroPortal(q: QuienPortal): Promise<PortalDinero> {
  const c = await uno<{ id: number }>('SELECT id::int FROM finanzas.contactos WHERE empresa_id = :e AND deleted_at IS NULL ORDER BY id LIMIT 1', { e: q.empresa });
  if (!c) return { cotizaciones: [], facturas: [], saldo: { por_cobrar: 0, tramos: KPI_VACIO.tramos } };
  const cotizaciones = await sel<PortalDinero['cotizaciones'][number]>(`SELECT d.id::int, coalesce(d.numero, '') AS numero, to_char(d.fecha, 'YYYY-MM-DD') AS fecha,
      to_char(d.vence, 'YYYY-MM-DD') AS vence, d.total::float AS total, d.moneda,
      CASE WHEN d.estado = 'aceptada' THEN 'facturada' WHEN d.aceptada_en IS NOT NULL THEN 'aceptada'
           WHEN d.vence < (now() AT TIME ZONE 'America/Santo_Domingo')::date THEN 'vencida' ELSE 'abierta' END AS estado,
      d.aceptada_en, coalesce(d.aceptada_nombre, '') AS aceptada_nombre, coalesce(d.token, '') AS token
    FROM ventas.documentos d WHERE d.contacto_id = :c AND d.tipo = 'cotizacion' AND d.deleted_at IS NULL AND d.estado NOT IN ('borrador', 'anulada')
   ORDER BY d.fecha DESC, d.id DESC LIMIT 50`, { c: c.id });
  const facturas = await sel<PortalDinero['facturas'][number]>(`SELECT d.id::int, coalesce(d.numero, '') AS numero, coalesce(d.ncf, '') AS ncf, to_char(d.fecha, 'YYYY-MM-DD') AS fecha,
      to_char(d.vence, 'YYYY-MM-DD') AS vence, d.moneda, d.total::float AS total, d.pagado::float AS pagado,
      greatest(d.total - d.acreditado - d.pagado, 0)::float AS saldo, coalesce(d.token, '') AS token,
      CASE WHEN d.estado = 'pagada' THEN 'pagada' WHEN d.vence < (now() AT TIME ZONE 'America/Santo_Domingo')::date THEN 'vencida'
           WHEN d.estado = 'parcial' THEN 'parcial' ELSE 'por_cobrar' END AS estado
    FROM ventas.documentos d WHERE d.contacto_id = :c AND d.tipo = 'factura' AND d.deleted_at IS NULL AND d.estado NOT IN ('borrador', 'anulada')
   ORDER BY d.fecha DESC, d.id DESC LIMIT 100`, { c: c.id });
  const k = await kpiDinero(c.id);
  return { cotizaciones, facturas, saldo: { por_cobrar: k.por_cobrar, tramos: k.tramos } };
}

/** El certificado de aptitud de un empleado de la empresa: solo finalizado y sin la entrega retenida por el cobro. */
export async function certificadoPortal(q: QuienPortal, id: number, p: Peticion): Promise<PortalCertificado> {
  const e = await uno<Fila>(`SELECT v.id::int, coalesce(v.codigo, '') AS codigo, v.estado, v.fecha_vencimiento::text AS fv, coalesce(v.dias_vigencia, 0)::int AS dias,
      v.aptitud, coalesce(v.aptitud_restricciones, '') AS ar, coalesce(v.lab_puesto, '') AS puesto, coalesce(v.lab_departamento, '') AS depto,
      coalesce(v.lab_empresa_nombre, '') AS lemp, v.aptitud_det, v.motivo_detalle, v.motivo_otro,
      p.nombre, coalesce(p.apellido, '') AS apellido, coalesce(p.cedula, '') AS cedula, coalesce(p.pasaporte, '') AS pasaporte,
      CASE WHEN p.fecha_nacimiento IS NULL THEN NULL ELSE date_part('year', age(p.fecha_nacimiento))::int END AS edad,
      em.nombre AS enombre, coalesce(em.nombre_comercial, '') AS ecom
    FROM clinico.evaluaciones v JOIN clinico.pacientes p ON p.id = v.paciente_id
    JOIN ocupacional.empleados m ON m.paciente_id = v.paciente_id AND m.empresa_id = v.empresa_id AND m.deleted_at IS NULL
    JOIN ocupacional.empresas em ON em.id = v.empresa_id
   WHERE v.id = :id AND v.empresa_id = :e AND v.estado = 'finalizado' AND v.deleted_at IS NULL`, { id, e: q.empresa });
  if (!e) throw new HttpError(404, 'Ese certificado no existe o todavía no está firmado.', 'no_encontrado');
  const ctx = await pdfCtx(null, id, 0);
  if (ctx.retenido) throw new HttpError(403, 'Este certificado se entrega cuando se pague su factura. Comuníquese con la clínica.', 'retenido');
  await registrarLog(0, 'portal_certificado', 'portal', `${q.nombre} (${q.correo}) descargó el certificado ${s(e.codigo)} desde el portal`, p, { referencia: id });
  return {
    f: { codigo: s(e.codigo), estado: 'finalizado', fecha_vencimiento: (e.fv as string) ?? null,
      paciente: { nombre: s(e.nombre), apellido: s(e.apellido), cedula: s(e.cedula), pasaporte: s(e.pasaporte), edad: e.edad == null ? null : Number(e.edad) } },
    v: { aptitud: (e.aptitud as string) ?? null, aptitud_restricciones: s(e.ar), lab_puesto: s(e.puesto), lab_departamento: s(e.depto), lab_empresa_nombre: s(e.lemp) },
    ex: { aptitud_det: limpiarAptitudDet(e.aptitud_det) }, motivo: { ...motivoLeer(e), txt: {} }, dias: Number(e.dias) || 0,
    empresa: { nombre: s(e.enombre), nombre_comercial: s(e.ecom) }, ctx: { ...ctx, archivos: [] },
  };
}
