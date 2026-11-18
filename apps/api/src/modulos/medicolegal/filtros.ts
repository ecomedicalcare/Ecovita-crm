import { ESTADO, numDesdeCodigo, OFFSET } from './comun';

/** WHERE de la bandeja, CSV, ZIP y «eliminar todo» (dlFiltros): lo que se ve es lo que se descarga o se borra. */
const FECHA = /^\d{4}-\d{2}-\d{2}$/;
export function filtros(f: Record<string, string | null | undefined>, conEstado = true) {
  const w = ['d.deleted_at IS NULL'], p: Record<string, unknown> = {};
  const q = (f.q ?? '').trim().slice(0, 80);
  if (q) {
    p.q = `%${q}%`;
    const or = ['p.nombre ILIKE :q', 'p.apellido ILIKE :q', "p.nombre || ' ' || coalesce(p.apellido,'') ILIKE :q", "coalesce(p.apellido,'') || ' ' || p.nombre ILIKE :q",
      'p.cedula ILIKE :q', 't.nombre ILIKE :q', 'd.procedimiento ILIKE :q', "m.nombre || ' ' || coalesce(m.apellido,'') ILIKE :q", 'd.firmante_nombre ILIKE :q'];
    const nc = numDesdeCodigo(q);
    if (nc) { or.push(nc >= OFFSET ? '(d.id = :qn AND d.legacy_id IS NULL)' : 'd.legacy_id = :qn'); p.qn = nc >= OFFSET ? nc - OFFSET : nc; }
    w.push(`(${or.join(' OR ')})`);
  }
  const e = f.estado ?? '';
  if (conEstado && ['pendiente', 'firmado', 'anulado', 'revocado'].includes(e)) { w.push(`${ESTADO} = :est`); p.est = e; }
  if (Number(f.tipo) > 0) { w.push('d.template_id = :tipo'); p.tipo = Number(f.tipo); }
  const proc = (f.proc ?? '').trim();
  if (proc === '__ninguno__') w.push("(d.procedimiento IS NULL OR d.procedimiento = '')");
  else if (proc === '__con__') w.push("(d.procedimiento IS NOT NULL AND d.procedimiento <> '')");
  else if (proc) { w.push('d.procedimiento = :proc'); p.proc = proc; }
  if (Number(f.medico) > 0) { w.push('d.medico_id = :med'); p.med = Number(f.medico); }
  if (FECHA.test(f.desde ?? '')) { w.push(`d.fecha_firma >= (:desde)::date AT TIME ZONE 'America/Santo_Domingo'`); p.desde = f.desde; }
  if (FECHA.test(f.hasta ?? '')) { w.push(`d.fecha_firma < ((:hasta)::date + 1) AT TIME ZONE 'America/Santo_Domingo'`); p.hasta = f.hasta; }
  if (f.firmante === 'representante') w.push("d.firmante_tipo = 'representante'");
  if (f.modo === 'paciente') w.push("d.modo_firma = 'paciente'");
  if (Number(f.paciente) > 0) { w.push('d.paciente_id = :pac'); p.pac = Number(f.paciente); }
  return { where: w.join(' AND '), p };
}
