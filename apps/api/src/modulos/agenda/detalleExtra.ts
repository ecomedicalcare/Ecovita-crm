import type { ExtrasCita } from '@ecovita/shared';
import { sel, uno } from '@/lib/pg';
import { puede, type Quien } from './comun';

/**
 * ag-3 · lo que el panel de la cita mostraba solo en otros módulos: su factura con el NCF y sus notas de crédito (Ventas),
 * la sala o el equipo de cada estudio, quién la agendó, y lo clínico (PACS, evaluación médica, insumos y alergias). Cada
 * parte sale solo con su permiso: Ventas con «Ver facturas», PACS, Evaluación e historia clínica con los suyos.
 */
export async function extrasCita(q: Quien, id: number, pacienteId: number | null): Promise<ExtrasCita> {
  const ver = { ventas: puede(q, 'puede_ver_facturas'), pacs: puede(q, 'puede_ver_pacs'), eval: puede(q, 'puede_ver_evaluaciones'), hc: puede(q, 'puede_ver_historia_clinica') };
  const [docs, recursos, agendo, pacs, ev, ins, alergias] = await Promise.all([
    ver.ventas ? sel<NonNullable<ExtrasCita['documentos']>[number]>(`SELECT d.id::int AS id, d.tipo, coalesce(d.numero, 'Borrador') AS numero, coalesce(d.ncf, '') AS ncf, d.estado, d.total::float AS total
        FROM ventas.documentos d WHERE d.deleted_at IS NULL AND d.tipo IN ('factura', 'nota_credito')
          AND (d.cita_id = :id OR d.documento_origen_id IN (SELECT f.id FROM ventas.documentos f WHERE f.cita_id = :id AND f.tipo = 'factura')
            -- la nota de crédito total le quita la cita a su factura (flu-2): la factura se halla por la nota
            OR d.id IN (SELECT n.documento_origen_id FROM ventas.documentos n WHERE n.cita_id = :id AND n.tipo = 'nota_credito'))
        ORDER BY d.id`, { id }).catch(() => []) : Promise.resolve(null),
    sel<{ estudio: string; recurso: string }>(`SELECT e.estudio, r.nombre AS recurso FROM agenda.cita_estudios e JOIN agenda.recursos r ON r.id = e.recurso_id
        WHERE e.cita_id = :id AND e.deleted_at IS NULL ORDER BY e.orden, e.id`, { id }).catch(() => []),
    uno<{ u: string | null }>(`SELECT u.nombre AS u FROM agenda.historial_citas h LEFT JOIN seguridad.usuarios u ON u.id = h.usuario_id
        WHERE h.cita_id = :id AND h.accion = 'crear' ORDER BY h.id LIMIT 1`, { id }),
    ver.pacs ? sel<NonNullable<ExtrasCita['pacs']>[number]>(`SELECT pe.id::int AS id, coalesce(pe.numero_estudio, '') AS numero, coalesce(pe.tipo_estudio, '') AS estudio, coalesce(pe.estado, '') AS estado,
          EXISTS (SELECT 1 FROM pacs.mapas m JOIN clinico.ordenes o ON o.id = m.orden_id WHERE m.estudio_id = pe.id AND m.deleted_at IS NULL
            AND o.por_facturar AND o.estado <> 'anulada') AS mapeo_por_facturar
        FROM pacs.estudios pe WHERE pe.cita_id = :id AND pe.deleted_at IS NULL ORDER BY pe.id`, { id }).catch(() => []) : Promise.resolve(null),
    ver.eval ? uno<{ id: number; codigo: string; estado: string }>(`SELECT id::int AS id, coalesce(codigo, '') AS codigo, coalesce(estado, '') AS estado FROM clinico.evaluaciones
        WHERE cita_id = :id AND deleted_at IS NULL ORDER BY id DESC LIMIT 1`, { id }).catch(() => null) : Promise.resolve(null),
    uno<{ docs: string[]; faltan: unknown }>(`SELECT documentos AS docs, faltantes AS faltan FROM inventario.consumos_cita WHERE cita_id = :id AND devuelto_en IS NULL ORDER BY id DESC LIMIT 1`, { id }).catch(() => null),
    ver.hc && pacienteId ? sel<{ a: string }>(`SELECT concat_ws(' · ', a.agente, nullif(a.severidad, '')) AS a FROM clinico.hc_alergias a JOIN clinico.historias_clinicas h ON h.id = a.historia_clinica_id
        WHERE h.paciente_id = :p AND a.deleted_at IS NULL AND h.deleted_at IS NULL AND coalesce(a.agente, '') <> '' ORDER BY a.id LIMIT 6`, { p: pacienteId }).catch(() => []) : Promise.resolve(null),
  ]);
  const faltan = Array.isArray(ins?.faltan) ? (ins!.faltan as { nombre?: string; item?: string }[]).map((x) => String(x.nombre ?? x.item ?? '')).filter(Boolean) : [];
  return { documentos: docs, recursos, agendo: agendo?.u ?? null, pacs, evaluacion: ev ?? null, insumos: ins ? { documentos: ins.docs ?? [], faltantes: faltan } : null,
    alergias: alergias ? alergias.map((x) => x.a) : null };
}
