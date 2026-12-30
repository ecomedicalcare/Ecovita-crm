import { CANALES_CITA } from '@ecovita/shared';
import { sel, uno } from '@/lib/pg';
import { cfgTexto } from '../acceso/config';
import { err, esFecha, exigir, log, puede, type Quien } from './comun';
import type { Peticion } from '../acceso/registro';
import { imgPara } from '../docmed/archivo';

/**
 * Datos para «Exportar» de la Agenda (exportar-pdf.php / CSV): las citas del rango con los filtros activos (estado,
 * búsqueda, médico, origen), con todos sus estudios, su médico y el total de ingresos (confirmadas + completadas, la
 * misma definición del CRM). El PDF y el CSV se arman en el navegador. Hasta 5.000 citas por exportación.
 */
export async function exportarCitas(q: Quien, s: URLSearchParams, p: Peticion) {
  exigir(puede(q, 'puede_ver_citas'));
  const desde = s.get('desde') ?? '', hasta = s.get('hasta') ?? '';
  if (!esFecha(desde) || !esFecha(hasta) || hasta < desde) throw err('Indica un rango de fechas válido.');
  const w = [`c.deleted_at IS NULL`, `to_char(c.fecha, 'YYYY-MM-DD') BETWEEN :d AND :h`];
  const pr: Record<string, unknown> = { d: desde, h: hasta };
  const estado = s.get('estado') ?? '';
  if (['pendiente', 'confirmada', 'completada', 'cancelada', 'no_show'].includes(estado)) { w.push('c.estado = :e'); pr.e = estado; }
  const b = (s.get('buscar') ?? '').trim().slice(0, 80);
  if (b) { w.push(`(c.nombre ILIKE :b OR c.email ILIKE :b OR c.telefono ILIKE :b OR c.cedula_pasaporte ILIKE :b OR c.estudio ILIKE :b)`); pr.b = `%${b}%`; }
  const med = Number(s.get('medico')) || 0;
  if (med) { w.push('(c.medico_id = :m OR EXISTS (SELECT 1 FROM agenda.cita_estudios x WHERE x.cita_id = c.id AND x.medico_id = :m AND x.deleted_at IS NULL))'); pr.m = med; }
  const origen = s.get('origen') ?? '';
  if (origen === 'web') w.push(`c.origen = 'web'`); else if (origen === 'admin') w.push(`coalesce(c.origen, 'admin') <> 'web'`);
  else if (origen in CANALES_CITA) (w.push('c.canal = :canal'), (pr.canal = origen));
  const W = w.join(' AND ');
  const citas = await sel<Record<string, unknown>>(`SELECT c.id::int, c.nombre, c.cedula_pasaporte, c.email, c.telefono, to_char(c.fecha, 'YYYY-MM-DD HH24:MI') AS fecha, c.estado,
      coalesce(c.origen, 'admin') AS origen, to_char(c.fecha_registro, 'YYYY-MM-DD HH24:MI') AS registro, c.notas, c.costo_final::float8 AS costo,
      coalesce(c.descuento_tipo, 'ninguno') <> 'ninguno' AS con_desc,
      coalesce((SELECT string_agg(ce.estudio, ', ' ORDER BY ce.orden, ce.id) FROM agenda.cita_estudios ce WHERE ce.cita_id = c.id AND ce.deleted_at IS NULL), c.estudio) AS estudio,
      CASE WHEN m.id IS NOT NULL THEN (CASE WHEN m.sexo = 'F' THEN 'Dra. ' ELSE 'Dr. ' END) || m.nombre || ' ' || coalesce(m.apellido, '') END AS medico
    FROM agenda.citas c LEFT JOIN clinico.medicos m ON m.id = c.medico_id WHERE ${W} ORDER BY c.fecha LIMIT 5000`, pr);
  // Total: solo confirmadas + completadas (el filtro de estado del listado no se aplica al total, como el CRM)
  const wt = w.filter((x) => !x.startsWith('c.estado'));
  const t = await uno<{ total: number; n: number }>(`SELECT coalesce(sum(c.costo_final), 0)::float8 AS total, count(*)::int AS n FROM agenda.citas c
      WHERE ${wt.join(' AND ')} AND c.estado IN ('confirmada', 'completada')`, pr);
  // SEG-AG-011: la bitácora guarda con qué filtros se exportó; la búsqueda (puede ser una cédula) va enmascarada
  const filtros = [estado && `estado ${estado}`, b && `búsqueda «${b.length > 3 ? `${b.slice(0, 2)}…${b.slice(-1)}` : '…'}»`, med && `médico #${med}`, origen && `origen ${origen}`].filter(Boolean);
  await log(q, 'exportar_citas', `Exportación de ${citas.length} citas (${desde} a ${hasta})${filtros.length ? `; filtros: ${filtros.join(', ')}` : ''}`, p);
  return {
    citas, total: t?.total ?? 0, n_total: t?.n ?? 0, desde, hasta,
    clinica: { nombre: await cfgTexto('clinic_name', 'Ecognia'), especialidad: await cfgTexto('clinic_specialty', ''), direccion: await cfgTexto('clinic_address', ''),
      telefono: await cfgTexto('clinic_phone', ''), email: await cfgTexto('clinic_email', ''), logo: (await imgPara(await cfgTexto('clinic_logo_path', ''))) || null },
  };
}
