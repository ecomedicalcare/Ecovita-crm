import { PERMISOS_TARJETA_MEDICO, type BloqueDash, type CifrasMedicoDash, type ClasePorFirmar, type DiaMedicoDash, type FilaConsultorio, type ListaMedicoDash, type MedicoDash, type TarjetaMedico, type TarjetaPanel } from '@ecovita/shared';
import { sel, uno } from '@/lib/pg';
import { medicoPedido, puedeAtender } from '../consultorio/comun';
import { enConsulta, porAtender, seguimiento, siguienteDe } from '../consultorio/bandeja';
import { puede, quien, type Quien } from '../historia/comun';
import { hoyRd } from '../historia/util';
import { porFirmar } from '../medicos/por-firmar';
import { bloque } from './cache';

/**
 * Panel del médico (con-5 · docs/plan-consultorio.md §4.2): «lo mío» siempre. El médico sale de la sesión con la misma
 * regla de la bandeja del Consultorio (`medicoPedido`); sin ficha no se consulta nada, porque un médico nulo significa
 * «todos» y eso es solo del superadmin. No pasa por la caché del tablero, que es común a todos los usuarios.
 */
const FILAS = 6;
const DIAS = 7;
type Q = Pick<Quien, 'uid' | 'claims'>;

const lista = (filas: FilaConsultorio[], destaca: (f: FilaConsultorio) => boolean): ListaMedicoDash =>
  ({ total: filas.length, destacadas: filas.filter(destaca).length, filas: filas.slice(0, FILAS) });

export async function panelMedico(q0: Q, todos: boolean, otorgadas: readonly TarjetaPanel[]): Promise<MedicoDash> {
  const q = await quien({ usuarioId: q0.uid, claims: q0.claims } as Parameters<typeof quien>[0]);
  // «Todas» solo lo oye quien es superadmin: a los demás se les ignora y ven lo suyo
  const med = medicoPedido(q, todos && q.claims.rol === 'superadmin' ? 'todos' : null);
  const base = { id: med || null, ficha: !!q.med, sin_ficha: med === 0, puede: { atender: puedeAtender(q), agendar: puede(q, 'puede_crear_citas') }, siguiente: null };
  if (med === 0) return { ...base, atender: null, consulta: null, seguimiento: null, firmar: null, agenda: null, cifras: null };

  const hoy = hoyRd();
  const si = <T>(t: TarjetaMedico, fn: () => Promise<T>): Promise<BloqueDash<T>> | null => (otorgadas.includes(t) && PERMISOS_TARJETA_MEDICO[t].some((p) => puede(q, p)) ? bloque(fn) : null);
  let siguiente: MedicoDash['siguiente'] = null;
  const [atender, consulta, sigue, firmar, agenda, cifras] = await Promise.all([
    si('med_atender', async () => {
      const f = await porAtender(med, hoy);
      siguiente = siguienteDe(f);
      return lista(f, (x) => x.estado === 'sala');
    }),
    si('med_consulta', async () => lista(await enConsulta(med), (x) => x.falta.length > 0)),
    si('med_seguimiento', async () => lista(await seguimiento(med), (x) => x.estado === 'vencido')),
    si('med_firmar', () => porFirmar(med, clasesDe(q), FILAS)),
    si('med_agenda', () => proximosDias(med, hoy)),
    si('med_cifras', () => cifrasDe(med, hoy)),
  ]);
  return { ...base, siguiente, atender, consulta, seguimiento: sigue, firmar, agenda, cifras };
}

/** Las clases de documento que el usuario puede abrir: no se le anuncia uno al que no puede entrar. */
export const clasesDe = (q: Q): ClasePorFirmar[] => [
  ...(puede(q, 'puede_ver_evaluaciones') ? ['evaluacion' as const, 'nota' as const] : []),
  ...(puede(q, 'puede_ver_pacs') ? ['informe' as const] : []),
];

/** Los 7 días que siguen, también los libres: cuántas citas, de qué hora a qué hora y si es feriado o está ausente. */
async function proximosDias(med: number | null, hoy: string): Promise<DiaMedicoDash[]> {
  return sel<DiaMedicoDash & Record<string, unknown>>(
    `SELECT g::date::text AS dia, coalesce(c.n, 0)::int AS citas, coalesce(c.sin, 0)::int AS sin_confirmar, c.desde, c.hasta,
            coalesce((SELECT 'Ausente: ' || a.motivo FROM clinico.medico_ausencias a WHERE a.medico_id = :med AND a.deleted_at IS NULL AND g::date BETWEEN a.desde AND a.hasta ORDER BY a.id LIMIT 1),
                     (SELECT 'Feriado: ' || f.nombre || CASE WHEN f.hora_cierre IS NULL THEN '' ELSE ', cierra a las ' || replace(replace(to_char(f.hora_cierre, 'FMHH12:MI AM'), 'AM', 'a. m.'), 'PM', 'p. m.') END FROM sistema.dias_festivos f WHERE f.activo AND f.deleted_at IS NULL AND f.fecha = g::date LIMIT 1)) AS nota
       FROM generate_series(:hoy::date + 1, :hoy::date + ${DIAS}, interval '1 day') g
       LEFT JOIN (SELECT x.fecha::date AS dia, count(*) AS n, count(*) FILTER (WHERE x.estado = 'pendiente') AS sin, to_char(min(x.fecha), 'HH24:MI') AS desde, to_char(max(x.fecha), 'HH24:MI') AS hasta
                    FROM agenda.citas x WHERE x.deleted_at IS NULL AND x.estado IN ('pendiente', 'confirmada') AND (:med::bigint IS NULL OR x.medico_id = :med)
                     AND x.fecha >= :hoy::date + 1 AND x.fecha < :hoy::date + ${DIAS + 1} GROUP BY 1) c ON c.dia = g::date
      ORDER BY g`, { med, hoy });
}

/** Consultas finalizadas de la semana y del mes, frente al mismo tramo anterior, y los diagnósticos de los últimos 90 días. */
async function cifrasDe(med: number | null, hoy: string): Promise<CifrasMedicoDash> {
  const HECHAS = `FROM (SELECT coalesce(c.cerrada_en, c.fecha_consulta)::date AS f, nullif(trim(c.diagnostico_cie10), '') AS codigo, nullif(trim(c.diagnostico_nombre), '') AS nombre
      FROM clinico.hc_consultas c JOIN clinico.historias_clinicas h ON h.id = c.historia_clinica_id AND h.deleted_at IS NULL
     WHERE c.deleted_at IS NULL AND c.estado = 'cerrada' AND (:med::bigint IS NULL OR c.medico_id = :med)) x`;
  const [n, dx] = await Promise.all([
    uno<Omit<CifrasMedicoDash, 'dx'> & Record<string, unknown>>(
      `WITH t AS (SELECT :hoy::date AS hoy, date_trunc('week', :hoy::date)::date AS sem, date_trunc('month', :hoy::date)::date AS mes)
       SELECT count(*) FILTER (WHERE x.f BETWEEN t.sem AND t.hoy)::int AS semana, count(*) FILTER (WHERE x.f BETWEEN t.sem - 7 AND t.hoy - 7)::int AS semana_prev,
              count(*) FILTER (WHERE x.f BETWEEN t.mes AND t.hoy)::int AS mes,
              count(*) FILTER (WHERE x.f >= (t.mes - interval '1 month')::date AND x.f <= (t.hoy - interval '1 month')::date)::int AS mes_prev
         ${HECHAS} CROSS JOIN t WHERE x.f >= t.hoy - 62`, { med, hoy }),
    sel<CifrasMedicoDash['dx'][number] & Record<string, unknown>>(
      `SELECT x.codigo, min(x.nombre) AS nombre, count(*)::int AS n ${HECHAS} WHERE x.nombre IS NOT NULL AND x.f > :hoy::date - 90 AND x.f <= :hoy::date
        GROUP BY x.codigo, CASE WHEN x.codigo IS NULL THEN lower(x.nombre) END ORDER BY n DESC, nombre LIMIT 5`, { med, hoy }),
  ]);
  return { semana: n?.semana ?? 0, semana_prev: n?.semana_prev ?? 0, mes: n?.mes ?? 0, mes_prev: n?.mes_prev ?? 0, dx };
}
