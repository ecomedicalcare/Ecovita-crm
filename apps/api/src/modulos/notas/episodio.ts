import { CLAVES_VITALES, frasesNota, type ContextoNota, type EpisodioNotas, type NotaCompleta, type OrigenNota } from '@ecovita/shared';
import { sel, uno } from '@/lib/pg';
import { cfg } from '../acceso/config';
import { sanear } from '../medicolegal/plantillas';
import { COLS, DESDE, VERSION, aFila, err, nn, puede, s, type Quien } from './comun';
import { medicosNota, origenAbierto, origenNota, vitalesDe } from './origen';

/**
 * El episodio (nota-evolucion.php › línea de tiempo) y el contexto del formulario o de la lectura de una nota. Las notas
 * del episodio van de la más reciente a la más vieja; la tendencia de signos usa las no anuladas, en orden cronológico.
 */
type Fila = Record<string, unknown>;
const col = (o: OrigenNota) => (o === 'evaluacion' ? 'n.evaluacion_id' : 'n.consulta_id');
const V = CLAVES_VITALES.map((k) => `n.${k}`).join(', ');

export async function episodioNotas(q: Quien, origen: OrigenNota, id: number): Promise<EpisodioNotas> {
  const o = await origenNota(origen, id, true);
  const notas = (await sel<Fila>(`SELECT ${COLS} ${DESDE} WHERE n.deleted_at IS NULL AND ${col(origen)} = :id ORDER BY n.fecha_nota DESC, n.hora_nota DESC NULLS LAST, n.id DESC`, { id })).map(aFila);
  const t = await sel<Fila>(`SELECT n.fecha_nota::text AS f, n.codigo, n.ta_sistolica, n.ta_diastolica, n.fc, n.spo2, n.temperatura, n.peso FROM clinico.notas_evolucion n
    WHERE n.deleted_at IS NULL AND n.estado <> 'anulado' AND ${col(origen)} = :id ORDER BY n.fecha_nota, n.id`, { id });
  const vivas = notas.filter((n) => n.estado !== 'anulado');
  return {
    origen: o, notas, origen_abierto: origenAbierto(o), perm: { crear: puede(q, 'puede_crear_evaluaciones'), eliminar: puede(q, 'puede_eliminar_evaluaciones') },
    resumen: { total: notas.length, firmadas: notas.filter((n) => n.estado === 'finalizado').length, borradores: notas.filter((n) => n.estado === 'borrador').length, ultima: vivas[0]?.fecha ?? null },
    tendencia: t.map((r) => ({ fecha: s(r.f), codigo: s(r.codigo), ta_s: nn(r.ta_sistolica), ta_d: nn(r.ta_diastolica), fc: nn(r.fc), spo2: nn(r.spo2), temperatura: nn(r.temperatura), peso: nn(r.peso) })),
  };
}

async function notaCompleta(id: number): Promise<NotaCompleta & { origen: OrigenNota; origen_id: number }> {
  const r = await uno<Fila>(`SELECT n.id::int, n.codigo, n.estado, n.estado_evolucion, n.fecha_nota::text AS f, to_char(n.hora_nota, 'HH24:MI') AS h, n.proximo_control::text AS prox,
      n.subjetivo, n.objetivo, n.analisis, n.plan, ${V}, n.medico_firma_id::int AS mf, n.origen, n.evaluacion_id::int AS eid, n.consulta_id::int AS cid,
      to_char(n.firmado_en AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD HH24:MI') AS firmado, coalesce(n.motivo_anulacion, '') AS motivo, n.legacy_id::int AS legacy_id, ${VERSION} AS version,
      coalesce((SELECT coalesce(nullif(u.nombre, ''), u.usuario) FROM seguridad.usuarios u WHERE u.id = n.medico_usuario_id), '') AS redacto
    FROM clinico.notas_evolucion n WHERE n.id = :id AND n.deleted_at IS NULL`, { id });
  if (!r) throw err('La nota no existe o está en la papelera.', 404, 'no_encontrado');
  const ad = await sel<Fila>(`SELECT ad.id::int, ad.texto, ad.motivo, to_char(ad.creado_en AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD HH24:MI') AS f,
      coalesce((SELECT coalesce(nullif(u.nombre, ''), u.usuario) FROM seguridad.usuarios u WHERE u.id = ad.autor_id), '') AS autor
    FROM clinico.notas_evolucion_adendas ad WHERE ad.nota_id = :id AND ad.deleted_at IS NULL ORDER BY ad.creado_en`, { id });
  const ev = s(r.estado_evolucion);
  return {
    id: Number(r.id), codigo: s(r.codigo), estado: (s(r.estado) || 'borrador') as NotaCompleta['estado'], evolucion: (['mejora', 'estable', 'empeora'].includes(ev) ? ev : null) as NotaCompleta['evolucion'],
    fecha: s(r.f), hora: (r.h as string) ?? null, proximo_control: (r.prox as string) ?? null, subjetivo: sanear(s(r.subjetivo)), objetivo: sanear(s(r.objetivo)),
    analisis: sanear(s(r.analisis)), plan: sanear(s(r.plan)), vitales: vitalesDe(r), medico_firma_id: nn(r.mf), firmado_en: (r.firmado as string) ?? null,
    motivo_anulacion: s(r.motivo), redacto: s(r.redacto), legacy_id: nn(r.legacy_id), version: s(r.version), adendas: ad.map((a) => ({ id: Number(a.id), texto: s(a.texto), motivo: s(a.motivo), fecha: s(a.f), autor: s(a.autor) })),
    origen: s(r.origen) === 'consulta' ? 'consulta' : 'evaluacion', origen_id: Number(s(r.origen) === 'consulta' ? r.cid : r.eid) || 0,
  };
}

const frasesCfg = async () => { const v = await cfg('notaevol_frases', null); try { return typeof v === 'string' ? JSON.parse(v) : v; } catch { return null; } };

/** Contexto del formulario/lectura: `id` (nota existente) o `origen`+`origen_id` (nota nueva). Incluye la nota anterior (no anulada). */
export async function contextoNota(q: Quien, id: number, origen0: OrigenNota, origenId0: number): Promise<ContextoNota> {
  const nota = id ? await notaCompleta(id) : null;
  const origen = nota?.origen ?? origen0, origenId = nota?.origen_id ?? origenId0;
  if (!origenId) throw err('Falta la evaluación o la consulta de la nota.');
  const o = await origenNota(origen, origenId, !!nota);
  const a = await uno<Fila>(`SELECT n.id::int, n.codigo, n.fecha_nota::text AS f, n.subjetivo, n.objetivo, n.analisis, n.plan, n.estado_evolucion, ${V}
    FROM clinico.notas_evolucion n WHERE n.deleted_at IS NULL AND n.estado <> 'anulado' AND ${col(origen)} = :oid AND n.id <> :id
      AND (:fecha::date IS NULL OR n.fecha_nota <= :fecha::date) ORDER BY n.fecha_nota DESC, n.id DESC LIMIT 1`, { oid: origenId, id: id || 0, fecha: nota?.fecha ?? null });
  const mu = await uno<{ id: number }>('SELECT id::int FROM clinico.medicos WHERE usuario_id = :u AND deleted_at IS NULL AND coalesce(activo, true) LIMIT 1', { u: q.uid });
  const ev = s(a?.estado_evolucion);
  return {
    origen: o, nota: nota ? (({ origen: _o, origen_id: _i, ...x }) => x)(nota) : null, origen_abierto: origenAbierto(o), medicos: await medicosNota(), medico_usuario: mu?.id ?? null,
    frases: frasesNota(await frasesCfg()), perm: { crear: puede(q, 'puede_crear_evaluaciones'), eliminar: puede(q, 'puede_eliminar_evaluaciones') },
    anterior: a ? { id: Number(a.id), codigo: s(a.codigo), fecha: s(a.f), subjetivo: sanear(s(a.subjetivo)), objetivo: sanear(s(a.objetivo)), analisis: sanear(s(a.analisis)),
      plan: sanear(s(a.plan)), evolucion: (['mejora', 'estable', 'empeora'].includes(ev) ? ev : null) as NotaCompleta['evolucion'], vitales: vitalesDe(a) } : null,
  };
}
