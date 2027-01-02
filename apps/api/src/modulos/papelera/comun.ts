import {
  ANIOS_CONSERVACION, HORAS_DESHACER_PROPIO, NOMBRES_PESTANA_PAPELERA, TIPOS_PAPELERA, destruiblePapelera, puedeBorrarPapelera, puedeRestaurarTipoPapelera, puedeVerTipoPapelera, tipoPapelera,
  type AccessClaims, type FilaPapeleraGeneral, type PestanaPapelera, type ProteccionPapelera, type TipoPapelera,
} from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { TIPOS_SQL, type TipoSql } from './tipos-sql';

/**
 * Papelera general (pap-1): piezas comunes. Cada tipo del registro lee su tabla; aquí se arma el SELECT de un tipo con las
 * mismas columnas para todos, y se juntan con UNION ALL. Lo que ve cada quien lo decide el registro (plan §6).
 */
export interface Quien { uid: number; claims: AccessClaims }
export const err = (msg: string, st = 400, codigo = 'validacion') => new HttpError(st, msg, codigo);

/** Tipos que esta persona ve (de una pestaña o de todas). */
export function tiposVisibles(q: Quien, pestana: PestanaPapelera | 'todo' = 'todo'): TipoPapelera[] {
  return TIPOS_PAPELERA.filter((x) => (pestana === 'todo' || x.pestana === pestana) && puedeVerTipoPapelera(q.claims.permisos, q.claims.rol, x));
}

export function exigirAlguna(q: Quien) {
  if (!tiposVisibles(q).length) throw err('No tienes permiso para ver la papelera. Pídeselo a un administrador.', 403, 'sin_permiso');
}

export function sqlDe(clave: string): TipoSql {
  const s = TIPOS_SQL[clave];
  if (!s) throw new Error(`Papelera: el tipo «${clave}» no tiene SQL en tipos-sql.ts`);
  return s;
}

const lit = (v: string) => `'${v.replaceAll("'", "''")}'`;

/** Fin de los años de conservación: desde su última fecha o desde que se borró, lo más reciente (una alergia vieja de alguien que sigue viniendo). */
const hasta = (desde?: string) => `greatest((${desde ?? 'NULL'})::timestamptz, x.deleted_at) + interval '${ANIOS_CONSERVACION} years'`;

/**
 * SELECT de un tipo con las columnas comunes. Solo lo borrado y no archivado (P2: lo archivado sale de la lista).
 * Los textos que entran al SQL salen del registro y de tipos-sql.ts (código, no del usuario): los filtros van con parámetros.
 */
export function selectTipo(x: TipoPapelera): string {
  const s = sqlDe(x.clave);
  const exp = s.expediente?.si ?? 'false', plazo = s.plazo?.si ?? 'false', nunca = s.nunca?.si ?? 'false';
  return `SELECT ${lit(x.clave)}::text AS tipo, ${lit(x.pestana)}::text AS pestana, x.id::int AS id,
    (${s.titulo})::text AS titulo, (${s.subtitulo})::text AS subtitulo, (${s.codigo})::text AS codigo, (${s.busca ?? 'NULL'})::text AS busca,
    p.id::int AS paciente_id, coalesce(nullif(trim(coalesce(p.nombre, '') || ' ' || coalesce(p.apellido, '')), ''), ${s.nombrePaciente ? `nullif(trim(${s.nombrePaciente}), '')` : 'NULL'}) AS paciente,
    x.deleted_at, x.deleted_by::int AS borrado_por_id, nullif(${s.motivo ?? 'x.motivo_borrado'}, '') AS motivo,
    CASE WHEN ${exp} THEN 'expediente' WHEN ${nunca} OR ${plazo} THEN 'plazo_anios' ELSE 'ninguna' END AS clase,
    CASE WHEN ${nunca} THEN ${lit(s.nunca?.motivo ?? '')} WHEN ${exp} THEN ${lit(s.expediente?.motivo ?? '')} WHEN ${plazo} THEN ${lit(s.plazo?.motivo ?? '')} END AS clase_motivo,
    CASE WHEN ${nunca} THEN NULL WHEN ${exp} THEN ${hasta(s.expediente?.desde)} WHEN ${plazo} THEN ${hasta(s.plazo?.desde)} END AS destruible_desde
  FROM ${s.desde}
  WHERE x.deleted_at IS NOT NULL AND x.archivado_en IS NULL`;
}

/** Une los tipos y les pone quién borró y cuándo vence (plazo de la pestaña, P1). */
export function unionTipos(tipos: TipoPapelera[]): string {
  return `SELECT u.*, coalesce(nullif(us.nombre, ''), us.usuario) AS borrado_por,
      u.deleted_at + make_interval(days => coalesce(pl.dias, 30)) AS vence_en
    FROM (${tipos.map(selectTipo).join('\n  UNION ALL\n')}) u
    LEFT JOIN seguridad.usuarios us ON us.id = u.borrado_por_id
    LEFT JOIN sistema.papelera_plazos pl ON pl.pestana = u.pestana`;
}

export interface FilaBd {
  tipo: string; pestana: PestanaPapelera; id: number; titulo: string | null; subtitulo: string | null; codigo: string | null;
  paciente_id: number | null; paciente: string | null; deleted_at: Date; borrado_por_id: number | null; borrado_por: string | null;
  motivo: string | null; clase: ProteccionPapelera; clase_motivo: string | null; destruible_desde: Date | null; vence_en: Date;
}

/** Con permiso (el general o el del módulo) o lo que uno mismo borró hace menos de 24 h (P3), salvo lo que es solo de su módulo. */
export const puedeRestaurarFila = (q: Quien, x: TipoPapelera, propio: boolean) =>
  puedeRestaurarTipoPapelera(q.claims.permisos, q.claims.rol, x) || (propio && !x.soloModulo);

const iso = (d: Date | string | null) => (d == null ? null : new Date(d).toISOString());
const DIA_MS = 86_400_000;

export function aFila(r: FilaBd, q: Quien, ahora = Date.now()): FilaPapeleraGeneral {
  const borrado = new Date(r.deleted_at).getTime(), vence = new Date(r.vence_en).getTime();
  const propio = r.borrado_por_id === q.uid && ahora - borrado < HORAS_DESHACER_PROPIO * 3_600_000;
  const proteccion = { clase: r.clase, motivo: r.clase_motivo, destruible_desde: iso(r.destruible_desde) };
  return {
    tipo: r.tipo, pestana: r.pestana, id: r.id,
    titulo: r.titulo || NOMBRES_PESTANA_PAPELERA[r.pestana], subtitulo: r.subtitulo, codigo: r.codigo,
    paciente_id: r.paciente_id, paciente: r.paciente,
    borrado_en: iso(r.deleted_at)!, borrado_por_id: r.borrado_por_id, borrado_por: r.borrado_por, motivo: r.motivo,
    vence_en: iso(r.vence_en)!, dias_restantes: Math.max(0, Math.ceil((vence - ahora) / DIA_MS)),
    proteccion,
    propio, puede_restaurar: puedeRestaurarFila(q, tipoPapelera(r.tipo)!, propio), puede_borrar: puedeBorrarPapelera(q.claims.rol) && destruiblePapelera(proteccion, ahora),
  };
}
