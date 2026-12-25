import { numeroVisita, type DocVisita, type OrigenTicket } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { sel, uno } from '@/lib/pg';
import { tipoDoc } from '../docmed/tipos';

/**
 * qr-2a (V1, Carlos, 18-dic-2026): la visita es el paciente en un día. La cita de la Agenda la ancla cuando existe
 * (un estudio o una evaluación con cita toma el día de la cita); si no, cuenta el día del documento. La sesión de la
 * base está en hora de Santo Domingo (lib/pg), así que `::date` es el día local.
 */
export interface Ancla { paciente: number; dia: string; cita: number | null }

const DESDE: Record<OrigenTicket, string> = {
  cita: `SELECT c.paciente_id::int AS p, c.fecha::date::text AS d, c.id::int AS c FROM agenda.citas c WHERE c.id = :id AND c.deleted_at IS NULL`,
  indicacion: `SELECT i.paciente_id::int AS p, i.fecha_emision::text AS d, NULL::int AS c FROM documentos.indicaciones i WHERE i.id = :id AND i.deleted_at IS NULL`,
  certificado: `SELECT x.paciente_id::int AS p, x.fecha_emision::date::text AS d, NULL::int AS c FROM documentos.certificados x WHERE x.id = :id AND x.deleted_at IS NULL`,
  evaluacion: `SELECT e.paciente_id::int AS p, coalesce(c.fecha, e.creado_en)::date::text AS d, c.id::int AS c FROM clinico.evaluaciones e
    LEFT JOIN agenda.citas c ON c.id = e.cita_id AND c.deleted_at IS NULL WHERE e.id = :id AND e.deleted_at IS NULL`,
  pacs: `SELECT s.paciente_id::int AS p, coalesce(c.fecha, s.fecha_realizacion, s.fecha_solicitud, s.creado_en)::date::text AS d, c.id::int AS c FROM pacs.estudios s
    LEFT JOIN agenda.citas c ON c.id = s.cita_id AND c.deleted_at IS NULL WHERE s.id = :id AND s.deleted_at IS NULL`,
  // qr-3: la factura recién cobrada (Agenda, POS o Ventas); su cita, si la tiene, ancla el día de la visita
  factura: `SELECT d.paciente_id::int AS p, coalesce(c.fecha::date, d.fecha)::text AS d, c.id::int AS c FROM ventas.documentos d
    LEFT JOIN agenda.citas c ON c.id = d.cita_id AND c.deleted_at IS NULL WHERE d.id = :id AND d.tipo = 'factura' AND d.deleted_at IS NULL`,
};

/** qr-3: ¿la factura lleva algún servicio clínico (imagen, consulta, evaluación…)? Una venta de solo productos no da ticket. */
export async function facturaClinica(id: number): Promise<boolean> {
  return !!(await uno(`SELECT 1 FROM ventas.lineas l JOIN finanzas.items i ON i.id = l.item_id LEFT JOIN finanzas.item_subcategorias sc ON sc.id = i.subcategoria_id
    WHERE l.documento_id = :id AND coalesce(i.servicio_clinico, sc.servicio_clinico, 'ninguno') <> 'ninguno' LIMIT 1`, { id }));
}

/** Paciente, día y cita del documento o la cita de donde se pide el ticket. */
export async function anclaDe(origen: OrigenTicket, id: number): Promise<Ancla> {
  const r = id > 0 ? await uno<{ p: number | null; d: string | null; c: number | null }>(DESDE[origen], { id }) : null;
  if (!r) throw new HttpError(404, 'No se encontró de dónde sacar el ticket.', 'no_encontrado');
  if (!r.p) throw new HttpError(422, 'Esta cita no tiene un paciente registrado. Regístrelo para imprimir su ticket de acceso.', 'sin_paciente');
  if (!r.d) throw new HttpError(422, 'El documento no tiene fecha.', 'sin_fecha');
  // Sin cita propia, la de ese paciente en ese día (si hay una sola) ancla la visita
  const cita = r.c ?? (await uno<{ id: number }>(`SELECT min(id)::int AS id FROM agenda.citas WHERE paciente_id = :p AND fecha::date = :d::date AND deleted_at IS NULL
    HAVING count(*) = 1`, { p: r.p, d: r.d }))?.id ?? null;
  return { paciente: r.p, dia: r.d.slice(0, 10), cita };
}

export interface FilaVisita { id: number; numero: string; impresiones: number }

/** La visita del paciente en ese día; la crea con su número la primera vez. */
export async function visitaDe(a: Ancla, uid: number): Promise<FilaVisita> {
  const hay = await uno<FilaVisita>(`SELECT id::int, numero, impresiones FROM documentos.visitas WHERE paciente_id = :p AND dia = :d::date AND deleted_at IS NULL`, { p: a.paciente, d: a.dia });
  if (hay) return hay;
  const n = Number((await uno<{ n: string }>(`SELECT nextval('documentos.visitas_numero_seq')::text AS n`))?.n ?? 0);
  const nueva = await uno<FilaVisita>(`INSERT INTO documentos.visitas (numero, paciente_id, dia, cita_id, creado_por) VALUES (:num, :p, :d::date, :c, :u)
    ON CONFLICT (paciente_id, dia) WHERE deleted_at IS NULL DO NOTHING RETURNING id::int, numero, impresiones`,
  { num: numeroVisita(a.dia.slice(0, 4), n), p: a.paciente, d: a.dia, c: a.cita, u: uid });
  // Dos pedidos a la vez: el segundo usa la visita que creó el primero
  return nueva ?? (await uno<FilaVisita>(`SELECT id::int, numero, impresiones FROM documentos.visitas WHERE paciente_id = :p AND dia = :d::date AND deleted_at IS NULL`, { p: a.paciente, d: a.dia }))!;
}

type F = { numero: string; titulo: string | null; estado: string; token: string | null; orden?: number | null; entregado?: boolean; orden_mapa?: number | null };
/** Un documento de la visita con lo que el portal necesita para descargarlo (token de /validar; en PACS, orden y entrega). */
export type DocInterno = DocVisita & { token: string | null; orden: number | null; entregado: boolean; orden_mapa?: number | null };
/** Los documentos de la visita, sin contenido clínico: tipo, número y si ya está listo (V4). */
export async function docsVisita(a: Ancla): Promise<DocInterno[]> {
  const v = { p: a.paciente, d: a.dia, c: a.cita ?? 0 };
  const [ind, cer, eva, pac] = await Promise.all([
    sel<F & { tipo: string }>(`SELECT numero_indicacion AS numero, coalesce(tipo, 'general') AS tipo, NULL AS titulo, estado, qr_token AS token FROM documentos.indicaciones
      WHERE paciente_id = :p AND fecha_emision = :d::date AND deleted_at IS NULL ORDER BY id`, v),
    sel<F>(`SELECT numero_certificado AS numero, 'Certificado médico' AS titulo, CASE WHEN estado = 'anulado' THEN 'anulado' ELSE 'listo' END AS estado, qr_token AS token
      FROM documentos.certificados WHERE paciente_id = :p AND fecha_emision::date = :d::date AND deleted_at IS NULL ORDER BY id`, v),
    sel<F>(`SELECT codigo AS numero, 'Evaluación médica' AS titulo, CASE estado WHEN 'anulado' THEN 'anulado' WHEN 'finalizado' THEN 'listo' ELSE 'proceso' END AS estado, qr_token AS token
      FROM clinico.evaluaciones WHERE paciente_id = :p AND deleted_at IS NULL AND (cita_id = :c OR creado_en::date = :d::date) ORDER BY id`, v),
    sel<F>(`SELECT s.numero_estudio AS numero, coalesce(nullif(s.tipo_estudio, ''), s.modalidad, 'Estudio de imágenes') AS titulo,
        CASE WHEN fi.token IS NOT NULL THEN 'listo' ELSE 'proceso' END AS estado, fi.token, s.orden_id::int AS orden,
        (SELECT m.orden_id::int FROM pacs.mapas m WHERE m.estudio_id = s.id AND m.deleted_at IS NULL ORDER BY m.version DESC LIMIT 1) AS orden_mapa,
        EXISTS (SELECT 1 FROM pacs.entregas en WHERE en.estudio_id = s.id AND en.deleted_at IS NULL) AS entregado
      FROM pacs.estudios s
      LEFT JOIN LATERAL (SELECT coalesce(i.qr_token, i.token_pub) AS token FROM pacs.informes i WHERE i.estudio_id = s.id AND i.estado_informe = 'final' AND i.deleted_at IS NULL
        ORDER BY i.id DESC LIMIT 1) fi ON true LEFT JOIN agenda.citas c ON c.id = s.cita_id
      WHERE s.paciente_id = :p AND s.deleted_at IS NULL AND (s.cita_id = :c OR coalesce(c.fecha, s.fecha_realizacion, s.fecha_solicitud, s.creado_en)::date = :d::date) ORDER BY s.id`, v),
  ]);
  const titulos = new Map<string, string>();
  for (const t of new Set(ind.map((x) => x.tipo))) titulos.set(t, (await tipoDoc(t)).titulo);
  const mas = (x: F) => ({ numero: x.numero, token: x.token ?? null, orden: x.orden ?? null, entregado: !!x.entregado, orden_mapa: x.orden_mapa ?? null });
  return [
    ...ind.map((x) => ({ ...mas(x), tipo: 'indicacion' as const, titulo: titulos.get(x.tipo) ?? 'Indicación médica', estado: x.estado === 'anulada' ? 'anulado' as const : 'listo' as const })),
    ...cer.map((x) => ({ ...mas(x), tipo: 'certificado' as const, titulo: x.titulo!, estado: x.estado as DocVisita['estado'] })),
    ...eva.map((x) => ({ ...mas(x), tipo: 'evaluacion' as const, titulo: x.titulo!, estado: x.estado as DocVisita['estado'] })),
    ...pac.map((x) => ({ ...mas(x), tipo: 'pacs' as const, titulo: x.titulo!, estado: x.estado as DocVisita['estado'] })),
  ];
}
