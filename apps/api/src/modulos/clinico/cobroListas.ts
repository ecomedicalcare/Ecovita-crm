import type { CobroFila, ServicioSinInforme } from '@ecovita/shared';
import { sel } from '@/lib/pg';
import { estadoCobro } from '../ventas/estadoCobro';
import { fin13Activo } from './ordenes';

/**
 * fin-13g · El cobro de cada fila en las listas de PACS, Evaluaciones y Certificados, y los servicios facturados sin
 * informe de la ficha del paciente. Con fin-13 apagado no se agrega nada (las pantallas quedan como antes).
 */
type Tabla = 'pacs' | 'evaluacion' | 'certificado';
const TABLA: Record<Tabla, string> = { pacs: 'pacs.estudios', evaluacion: 'clinico.evaluaciones', certificado: 'documentos.certificados' };

export async function cobroFila(orden: number): Promise<CobroFila | null> {
  const r = await estadoCobro(orden);
  if (!r || r.estado === 'legado') return null;
  return { estado: r.estado, factura_id: r.factura?.id ?? null, factura: r.factura?.numero ?? null, saldo: r.saldo, entregar: r.entregar };
}

/** Pone `cobro` en cada fila (por su id) de la página de la lista. */
export async function ponerCobro<T extends { id: number; cobro?: CobroFila | null }>(items: T[], tipo: Tabla): Promise<T[]> {
  if (!items.length || !(await fin13Activo())) return items;
  const ords = await sel<{ id: number; o: number }>(`SELECT id::int, orden_id::int AS o FROM ${TABLA[tipo]} WHERE id = ANY(:ids::bigint[]) AND orden_id IS NOT NULL`,
    { ids: items.map((x) => x.id) });
  const m = new Map<number, CobroFila | null>();
  for (const x of ords) m.set(x.id, await cobroFila(x.o));
  for (const it of items) it.cobro = m.get(it.id) ?? null;
  return items;
}

const SERV: Record<string, string> = { imagen: 'Imagen', evaluacion: 'Evaluación', consulta: 'Consulta', certificado: 'Certificado', laboratorio: 'Laboratorio' };

/** Ficha del paciente: lo que tiene orden y todavía no tiene su informe firmado o su documento emitido. */
export async function sinInforme(pacienteId: number): Promise<ServicioSinInforme[]> {
  if (!(await fin13Activo())) return [];
  const rows = await sel<Record<string, unknown>>(`SELECT o.id::int AS orden, o.servicio, to_char(o.creado_en AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD') AS fecha,
      coalesce(nullif(btrim(ce.estudio), ''), i.nombre, '') AS estudio,
      e.id::int AS eid, e.numero_estudio AS ecod, e.estado AS eest, v.id::int AS vid, v.codigo AS vcod, v.estado AS vest,
      c.id::int AS cid, coalesce(c.numero_certificado, 'Borrador') AS ccod, c.estado AS cest, h.id::int AS hid, h.estado AS hest
    FROM clinico.ordenes o LEFT JOIN agenda.cita_estudios ce ON ce.id = o.cita_estudio_id LEFT JOIN finanzas.items i ON i.id = o.item_id
    LEFT JOIN pacs.estudios e ON e.orden_id = o.id AND e.deleted_at IS NULL LEFT JOIN clinico.evaluaciones v ON v.orden_id = o.id AND v.deleted_at IS NULL
    LEFT JOIN documentos.certificados c ON c.orden_id = o.id AND c.deleted_at IS NULL LEFT JOIN clinico.hc_consultas h ON h.orden_id = o.id AND h.deleted_at IS NULL
    WHERE o.paciente_id = :p AND o.estado NOT IN ('anulada', 'informado', 'entregado')
      AND NOT coalesce(e.estado IN ('informado', 'entregado'), false) AND NOT coalesce(v.estado = 'finalizado', false)
      AND NOT coalesce(c.estado IN ('activo', 'vencido'), false) AND NOT coalesce(h.estado = 'cerrada', false)
    ORDER BY o.creado_en, o.id LIMIT 50`, { p: pacienteId });
  const out: ServicioSinInforme[] = [];
  for (const r of rows) {
    const [reg, ruta, est] = r.eid ? [r.ecod, `/pacs/${r.eid}`, r.eest] : r.vid ? [r.vcod, `/evaluacion_medica/${r.vid}`, r.vest]
      : r.cid ? [r.ccod, `/certificados/${r.cid}`, r.cest] : r.hid ? [`CONS-${r.hid}`, null, r.hest] : [null, null, null];
    out.push({ orden: Number(r.orden), servicio: SERV[String(r.servicio)] ?? String(r.servicio), estudio: String(r.estudio ?? ''), fecha: String(r.fecha ?? ''),
      registro: (reg as string) ?? null, ruta: (ruta as string) ?? null, registro_estado: (est as string) ?? null, cobro: await cobroFila(Number(r.orden)) });
  }
  return out;
}
