import { CLAVES_VITALES, type DocNota, type PdfNotas } from '@ecovita/shared';
import { sel } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { cfgBool } from '../acceso/config';
import { pdfCtx } from '../evaluaciones/pdf';
import { puedeEntregar, sinPermisoEntrega } from '../clinico/barrera';
import { fin13Activo } from '../clinico/ordenes';
import { sanear } from '../medicolegal/plantillas';
import { DESDE, edadTexto, err, filtrosDe, log, nn, s, where, type Quien } from './comun';

/**
 * Datos del PDF de las notas: el documento se arma en el navegador, como
 * el de Evaluación médica. Firma y sello van incrustados (nunca la ruta). Una nota o un lote (ZIP: solo firmadas, máximo
 * 500, como el CRM). Cada pedido queda en la bitácora.
 */
type Fila = Record<string, unknown>;
const V = CLAVES_VITALES.map((k) => `n.${k}`).join(', ');
export const ZIP_MAX = 500;

export async function pdfNotas(q: Quien, i: { ids?: unknown; todo?: unknown; filtros?: unknown; zip?: unknown }, p: Peticion): Promise<PdfNotas> {
  let ids = (Array.isArray(i.ids) ? i.ids : []).map(Number).filter((x) => Number.isInteger(x) && x > 0);
  if (i.todo) { const f = filtrosDe((i.filtros ?? {}) as Record<string, unknown>), w = where({ ...f, estado: 'finalizado' }); ids = (await sel<{ id: number }>(`SELECT n.id::int ${DESDE} WHERE ${w.where}`, w.p)).map((x) => x.id); }
  if (!ids.length) throw err(i.zip ? 'No hay notas firmadas para descargar.' : 'Nota no encontrada.', 404, 'no_encontrado');
  if (ids.length > ZIP_MAX) throw err(`Serían ${ids.length} notas y el máximo por ZIP es ${ZIP_MAX}: acota por fecha, médico o estado y descarga en tandas.`, 413, 'demasiadas');
  const rows = await sel<Fila>(`SELECT n.id::int, n.codigo, n.estado, n.estado_evolucion, n.fecha_nota::text AS f, to_char(n.hora_nota, 'HH24:MI') AS h, n.proximo_control::text AS prox,
      n.subjetivo, n.objetivo, n.analisis, n.plan, ${V}, n.medico_firma_id::int AS mf, n.origen, n.evaluacion_id::int AS eid, n.legacy_id::int AS lid, n.qr_token AS qr,
      coalesce(e.orden_id, (SELECT hc.orden_id FROM clinico.hc_consultas hc WHERE hc.id = n.consulta_id))::int AS orden,
      to_char(n.firmado_en AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD HH24:MI') AS firmado, coalesce(n.motivo_anulacion, '') AS motivo,
      coalesce(e.codigo, 'CONS-' || n.consulta_id, '') AS ocod, p.nombre AS pn, coalesce(p.apellido, '') AS pa, coalesce(p.sexo, '') AS ps,
      p.fecha_nacimiento::text AS pfn, coalesce(nullif(p.cedula, ''), p.pasaporte, '') AS pdoc, coalesce(p.telefono, '') AS ptel, coalesce(p.direccion, '') AS pdir,
      coalesce((SELECT coalesce(nullif(u.nombre, ''), u.usuario) FROM seguridad.usuarios u WHERE u.id = n.medico_usuario_id), '') AS redacto
    FROM clinico.notas_evolucion n JOIN clinico.pacientes p ON p.id = n.paciente_id LEFT JOIN clinico.evaluaciones e ON e.id = n.evaluacion_id
    WHERE n.id = ANY(:ids::bigint[]) AND n.deleted_at IS NULL ${i.zip ? "AND n.estado = 'finalizado'" : ''} ORDER BY n.fecha_nota DESC, n.id DESC`, { ids });
  if (!rows.length) throw err(i.zip ? 'No hay notas firmadas para descargar.' : 'Nota no encontrada.', 404, 'no_encontrado');
  const lista = rows.map((r) => Number(r.id));
  const ad = await sel<Fila>(`SELECT ad.nota_id::int AS nid, ad.id::int, ad.texto, ad.motivo, to_char(ad.creado_en AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD HH24:MI') AS f,
      coalesce((SELECT coalesce(nullif(u.nombre, ''), u.usuario) FROM seguridad.usuarios u WHERE u.id = ad.autor_id), '') AS autor
    FROM clinico.notas_evolucion_adendas ad WHERE ad.nota_id = ANY(:ids::bigint[]) AND ad.deleted_at IS NULL ORDER BY ad.creado_en`, { ids: lista });
  const es = await sel<Fila>(`SELECT x.nid, x.categoria, x.nombre FROM (
      SELECT n.id::int AS nid, coalesce(a.categoria, 'otro') AS categoria, coalesce(a.nombre_mostrar, a.nombre_archivo, 'archivo') AS nombre, a.creado_en
        FROM clinico.notas_evolucion n JOIN clinico.evaluacion_archivos a ON a.evaluacion_id = n.evaluacion_id AND a.deleted_at IS NULL WHERE n.id = ANY(:ids::bigint[])
      UNION ALL SELECT a.nota_id::int, coalesce(a.categoria, 'otro'), coalesce(a.nombre_original, 'archivo'), a.creado_en
        FROM clinico.notas_evolucion_adjuntos a WHERE a.nota_id = ANY(:ids::bigint[]) AND a.deleted_at IS NULL) x ORDER BY x.creado_en`, { ids: lista });
  // Centro y ajustes, una vez; médicos, uno por médico distinto
  const base = await pdfCtx(q, 0, 0);
  const meds = new Map<number, DocNota['medico']>();
  for (const mf of [...new Set(rows.map((r) => Number(r.mf) || 0).filter(Boolean))]) {
    const c = await pdfCtx(q, 0, mf), m = c.medico;
    const ced = await sel<{ c: string }>('SELECT coalesce(cedula, \'\') AS c FROM clinico.medicos WHERE id = :id', { id: mf });
    meds.set(mf, m ? { titulo: m.titulo, nombre: m.nombre, especialidad: m.especialidad, exequatur: m.exequatur, cmd: m.cmd, cedula: ced[0]?.c ?? '', firma: m.firma, sello: m.sello, sello_forma: m.sello_forma } : null);
  }
  // fin-13d (D7): la nota hereda la orden de su evaluación o consulta; con la entrega retenida sale sin firma ni sello
  const f13 = await fin13Activo(), ret = new Set<number>(), sinPerm = await sinPermisoEntrega(q);
  if (f13) for (const r of rows) if (sinPerm || (r.orden && !(await puedeEntregar(Number(r.orden))))) ret.add(Number(r.id));
  const docs = rows.map((r): DocNota => {
    const id = Number(r.id), ev = s(r.estado_evolucion);
    return {
      nota: { id, codigo: s(r.codigo), estado: (s(r.estado) || 'borrador') as DocNota['nota']['estado'], evolucion: (['mejora', 'estable', 'empeora'].includes(ev) ? ev : null) as DocNota['nota']['evolucion'],
        fecha: s(r.f), hora: (r.h as string) ?? null, proximo_control: (r.prox as string) ?? null, subjetivo: sanear(s(r.subjetivo)), objetivo: sanear(s(r.objetivo)),
        analisis: sanear(s(r.analisis)), plan: sanear(s(r.plan)), vitales: Object.fromEntries(CLAVES_VITALES.map((k) => [k, nn(r[k])])), medico_firma_id: nn(r.mf),
        firmado_en: (r.firmado as string) ?? null, motivo_anulacion: s(r.motivo), redacto: s(r.redacto), legacy_id: nn(r.lid),
        adendas: ad.filter((a) => Number(a.nid) === id).map((a) => ({ id: Number(a.id), texto: s(a.texto), motivo: s(a.motivo), fecha: s(a.f), autor: s(a.autor) })),
        origen: s(r.origen) === 'consulta' ? 'consulta' : 'evaluacion', origen_codigo: s(r.ocod) },
      paciente: { nombre: s(r.pn), apellido: s(r.pa), edad: edadTexto((r.pfn as string) ?? null, s(r.f)), sexo: s(r.ps), documento: s(r.pdoc), nacimiento: (r.pfn as string) ?? null, telefono: s(r.ptel), direccion: s(r.pdir) },
      estudios: es.filter((x) => Number(x.nid) === id).map((x) => ({ categoria: s(x.categoria), nombre: s(x.nombre) })),
      medico: ((m) => (m && ret.has(id) ? { ...m, firma: null, sello: null } : m))(meds.get(Number(r.mf) || 0) ?? null),
      retenido: ret.has(id) ? 'Vista previa: la entrega está retenida hasta que se pague la factura.' : null,
      // fcu-6: el QR de validación sale solo en la nota firmada y entregable
      qr: s(r.estado) === 'finalizado' && !ret.has(id) ? s(r.qr) || null : null,
    };
  });
  await log(q, i.zip ? 'descargar_zip' : 'descargar_pdf', i.zip ? `ZIP de ${docs.length} ${docs.length === 1 ? 'nota' : 'notas'} de evolución` : `PDF de la nota ${docs[0]!.nota.codigo}`, p, i.zip ? undefined : docs[0]!.nota.id);
  return { docs, centro: base.centro, cfg: { firma: await cfgBool('notaevol_pdf_firma', true), sello: await cfgBool('notaevol_pdf_sello_medico', true), sello_pos: base.cfg.sello_pos,
    firma_w: base.cfg.firma_w, firma_h: base.cfg.firma_h, sello_mm: base.cfg.sello_mm, sello_w: base.cfg.sello_w, sello_h: base.cfg.sello_h } };
}
