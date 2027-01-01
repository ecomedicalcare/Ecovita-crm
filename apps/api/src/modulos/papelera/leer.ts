import {
  DIAS_PAPELERA, NOMBRES_PESTANA_PAPELERA, PESTANAS_PAPELERA, filtrosPapeleraSchema, puedeBorrarTipoPapelera,
  puedeRestaurarTipoPapelera, tipoPapelera, tiposDePestana, type DetallePapeleraGeneral, type ListaPapeleraGeneral, type ResumenPapeleraGeneral,
} from '@ecovita/shared';
import { sel, uno } from '@/lib/pg';
import { aFila, err, exigirAlguna, sqlDe, tiposVisibles, unionTipos, type FilaBd, type Quien } from './comun';

/**
 * Lecturas de la Papelera general (pap-1): resumen (contadores por pestaña), lista (una pestaña o «todo», paginada) y
 * detalle (panel Ver). Solo leen: restaurar y borrar llegan en pap-2 y pap-4.
 */

/** Contadores de cada pestaña que esta persona ve (P5: las vacías salen con 0). */
export async function resumen(q: Quien): Promise<ResumenPapeleraGeneral> {
  exigirAlguna(q);
  const tipos = tiposVisibles(q);
  const filas = await sel<{ pestana: string; total: number; semana: number }>(
    `SELECT u.pestana, count(*)::int AS total, count(*) FILTER (WHERE u.vence_en < now() + interval '7 days')::int AS semana
     FROM (${unionTipos(tipos)}) u GROUP BY u.pestana`);
  const plazos = await sel<{ pestana: string; dias: number }>('SELECT pestana, dias FROM sistema.papelera_plazos');
  const por = new Map(filas.map((f) => [f.pestana, f])), dias = new Map(plazos.map((p) => [p.pestana, Number(p.dias)]));
  const visibles = new Set(tipos.map((x) => x.pestana));
  const pestanas = PESTANAS_PAPELERA.filter((p) => visibles.has(p)).map((clave) => ({
    clave, etiqueta: NOMBRES_PESTANA_PAPELERA[clave], total: por.get(clave)?.total ?? 0, vencen_semana: por.get(clave)?.semana ?? 0,
    dias: dias.get(clave) ?? DIAS_PAPELERA.defecto,
  }));
  return { pestanas, total: pestanas.reduce((a, p) => a + p.total, 0), vencen_semana: pestanas.reduce((a, p) => a + p.vencen_semana, 0) };
}

/** Una pestaña (o todas las permitidas), con búsqueda, quién borró, «vence esta semana» y páginas. */
export async function lista(q: Quien, s: URLSearchParams): Promise<ListaPapeleraGeneral> {
  exigirAlguna(q);
  const f = filtrosPapeleraSchema.safeParse(Object.fromEntries(s));
  if (!f.success) throw err(f.error.issues[0]?.message ?? 'Filtros no válidos.');
  const { pestana, q: texto, por, vence_pronto, pagina, por_pagina } = f.data;
  const tipos = tiposVisibles(q, pestana);
  if (!tipos.length) {
    if (pestana !== 'todo' && tiposDePestana(pestana).length) throw err('No tienes permiso para ver esta pestaña de la papelera.', 403, 'sin_permiso');
    return { filas: [], total: 0, pagina: 1, paginas: 1, por_pagina };
  }
  const w: string[] = [], r: Record<string, unknown> = { lim: por_pagina, off: (pagina - 1) * por_pagina };
  if (texto) {
    w.push(`(u.titulo ILIKE :q OR u.codigo ILIKE :q OR u.paciente ILIKE :q OR u.subtitulo ILIKE :q OR u.motivo ILIKE :q)`);
    r.q = `%${texto.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
  }
  if (por) { w.push('u.borrado_por_id = :por'); r.por = por; }
  if (vence_pronto) w.push(`u.vence_en < now() + interval '7 days'`);
  const filas = await sel<FilaBd & { n: number }>(
    `SELECT u.*, count(*) OVER ()::int AS n FROM (${unionTipos(tipos)}) u ${w.length ? `WHERE ${w.join(' AND ')}` : ''}
     ORDER BY u.deleted_at DESC, u.tipo, u.id DESC LIMIT :lim OFFSET :off`, r);
  const total = filas[0]?.n ?? 0, ahora = Date.now();
  return { filas: filas.map((x) => aFila(x, q, ahora)), total, pagina, paginas: Math.max(1, Math.ceil(total / por_pagina)), por_pagina };
}

/** Panel Ver: la fila, lo que vuelve con ella, los choques y qué puede hacer esta persona. */
export async function detalle(q: Quien, s: URLSearchParams): Promise<DetallePapeleraGeneral> {
  const x = tipoPapelera(s.get('tipo') ?? ''), id = Number(s.get('id')) || 0;
  if (!x || !id) throw err('Falta el tipo o el número del elemento.');
  if (!tiposVisibles(q, x.pestana).some((t) => t.clave === x.clave)) throw err('No tienes permiso para ver esta pestaña de la papelera.', 403, 'sin_permiso');
  const f = await uno<FilaBd>(`SELECT * FROM (${unionTipos([x])}) u WHERE u.id = :id`, { id });
  if (!f) throw err('Ese elemento ya no está en la papelera.', 404, 'no_encontrado');
  const fila = aFila(f, q), sq = sqlDe(x.clave);
  const arrastra = Object.entries(sq.arrastra ?? {});
  const choques = Object.entries(sq.choques ?? {});
  const extra = arrastra.length || choques.length
    ? await uno<Record<string, number | boolean>>(`SELECT ${[
      ...arrastra.map(([, c], i) => `(${c})::int AS a${i}`), ...choques.map(([, c], i) => `coalesce((${c}), false) AS c${i}`),
    ].join(', ')} FROM ${sq.desde.split(' ')[0]} x WHERE x.id = :id`, { id })
    : null;
  const permisos = q.claims.permisos, rol = q.claims.rol, pr = fila.proteccion;
  const destruible = pr.clase === 'ninguna' || (pr.clase === 'plazo_anios' && !!pr.destruible_desde && Date.parse(pr.destruible_desde) <= Date.now());
  const quien = fila.borrado_por ? `${fila.borrado_por} · ` : '';
  const datos = [
    { etiqueta: 'Qué es', valor: x.nombre },
    fila.codigo && { etiqueta: 'Código', valor: fila.codigo },
    fila.paciente && { etiqueta: 'Paciente', valor: fila.paciente },
    fila.subtitulo && { etiqueta: 'Detalle', valor: fila.subtitulo },
    { etiqueta: 'Borrado', valor: `${quien}${new Date(fila.borrado_en).toLocaleString('es-DO', { timeZone: 'America/Santo_Domingo' })}` },
    fila.motivo && { etiqueta: 'Motivo', valor: fila.motivo },
    pr.motivo && { etiqueta: 'Protección', valor: pr.motivo },
  ].filter((d): d is { etiqueta: string; valor: string } => !!d);
  return {
    fila, datos,
    arrastra: arrastra.map(([etiqueta], i) => ({ etiqueta, n: Number(extra?.[`a${i}`] ?? 0) })).filter((a) => a.n > 0),
    choques: choques.filter((_, i) => extra?.[`c${i}`] === true).map(([t]) => t),
    puede_restaurar: fila.propio || puedeRestaurarTipoPapelera(permisos, rol, x),
    puede_borrar: destruible && puedeBorrarTipoPapelera(permisos, rol, x),
    ruta: x.ruta,
  };
}

