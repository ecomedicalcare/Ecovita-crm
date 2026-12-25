import type { PorFacturar, RespPorFacturar } from '@ecovita/shared';
import { sel, uno } from '@/lib/pg';
import { exigir, s, type Quien } from './comun';

/**
 * fin-13e · «Por facturar» (Ventas › Caja): lo atendido sin factura con su motivo, quién lo autorizó y cuántos días lleva.
 * `vista=hoy` es el listado diario (para el superadmin y quien revisa la caja): todo lo atendido sin factura ese día,
 * esté pendiente o ya facturado. Solo lectura; se factura desde la cita (Agenda › Cobrar con «Emitir factura»).
 */
const SERV: Record<string, string> = { imagen: 'Imagen', evaluacion: 'Evaluación', consulta: 'Consulta', certificado: 'Certificado', laboratorio: 'Laboratorio' };

export async function porFacturar(q: Quien, vista: string, dia: string): Promise<RespPorFacturar> {
  exigir(q, 'puede_ver_facturas', 'No tienes permiso para ver lo que falta por facturar.');
  const hoy = vista === 'hoy', d = /^\d{4}-\d{2}-\d{2}$/.test(dia) ? dia : null;
  const filas = await sel<Record<string, unknown>>(`SELECT o.id::int, to_char(o.creado_en AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD HH24:MI') AS fecha,
      o.urgente, coalesce(o.motivo_sin_factura, '') AS motivo, o.servicio, o.cita_id::int AS cita, p.id::int AS pid,
      trim(p.nombre || ' ' || coalesce(p.apellido, '')) AS pn, coalesce(nullif(u.nombre, ''), u.usuario, '') AS autorizo,
      coalesce(nullif(btrim(ce.estudio), ''), i.nombre, '') AS estudio, f.numero AS factura,
      coalesce((SELECT e.numero_estudio FROM pacs.estudios e WHERE e.orden_id = o.id AND e.deleted_at IS NULL LIMIT 1),
        (SELECT v.codigo FROM clinico.evaluaciones v WHERE v.orden_id = o.id AND v.deleted_at IS NULL LIMIT 1),
        (SELECT e.numero_estudio FROM pacs.mapas m JOIN pacs.estudios e ON e.id = m.estudio_id WHERE m.orden_id = o.id AND m.deleted_at IS NULL LIMIT 1)) AS registro,
        EXISTS (SELECT 1 FROM pacs.mapas m WHERE m.orden_id = o.id AND m.deleted_at IS NULL) AS mapeo, o.item_id::int AS item,
      (current_date - (o.creado_en AT TIME ZONE 'America/Santo_Domingo')::date)::int AS dias
    FROM clinico.ordenes o JOIN clinico.pacientes p ON p.id = o.paciente_id LEFT JOIN seguridad.usuarios u ON u.id = o.autorizado_por
    LEFT JOIN agenda.cita_estudios ce ON ce.id = o.cita_estudio_id LEFT JOIN finanzas.items i ON i.id = o.item_id LEFT JOIN ventas.documentos f ON f.id = o.factura_id
    WHERE o.origen = 'sin_factura' AND o.estado <> 'anulada'
      AND ${hoy ? `(o.creado_en AT TIME ZONE 'America/Santo_Domingo')::date = coalesce(:d::date, (now() AT TIME ZONE 'America/Santo_Domingo')::date)` : 'o.por_facturar'}
    ORDER BY o.creado_en ${hoy ? 'DESC' : 'ASC'}, o.id LIMIT 300`, { d });
  const items = filas.map((r): PorFacturar => ({ id: Number(r.id), fecha: s(r.fecha), urgente: !!r.urgente, motivo: s(r.motivo), autorizo: s(r.autorizo),
    servicio: SERV[s(r.servicio)] ?? s(r.servicio), estudio: s(r.estudio), paciente: { id: Number(r.pid), nombre: s(r.pn) }, cita_id: (r.cita as number) ?? null,
    registro: (r.registro as string) ?? null, factura: (r.factura as string) ?? null, dias: Number(r.dias) || 0,
    mapeo: r.mapeo && r.item ? { item_id: Number(r.item) } : null }));
  const n = await uno<{ n: number }>(`SELECT count(*)::int AS n FROM clinico.ordenes WHERE por_facturar AND estado <> 'anulada'`);
  return { items, pendientes: n?.n ?? 0 };
}
