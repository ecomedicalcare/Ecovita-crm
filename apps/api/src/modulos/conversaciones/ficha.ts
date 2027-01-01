import type { CitaChat, FichaConversacion, PacienteChat } from '@ecovita/shared';
import { sel, uno } from '@/lib/pg';
import { puede, type Quien } from '../agenda/comun';
import { medicoPropio } from '../agenda/propias';
import { ES_SU_TELEFONO, NO_ESTA, diezDe } from './bandeja';

/**
 * Ronda 3 · La ficha al lado de la conversación: quién es y sus próximas citas. Un teléfono puede ser de varios de una familia, así
 * que salen todos y nunca se da por hecho cuál escribe. Edad y seguro piden «Ver pacientes»; las citas, «Ver la agenda». Nada clínico.
 */
type Cita = CitaChat & { paciente_id: number | null; futura: boolean };
const limpia = ({ paciente_id: _p, futura: _f, ...c }: Cita): CitaChat => c;
export async function ficha(q: Quien, id: number): Promise<FichaConversacion> {
  const c = await uno<{ canal: string; contacto: string }>('SELECT canal, contacto FROM sistema.conversaciones WHERE id = :id', { id });
  if (!c) throw NO_ESTA();
  const d = diezDe(c.canal, c.contacto), verP = puede(q, 'puede_ver_pacientes'), citas = puede(q, 'puede_ver_citas');
  if (!d) return { pacientes: [], sueltas: [], citas };
  const gente = await sel<Omit<PacienteChat, 'proximas' | 'ultima'>>(`SELECT p.id::int, trim(p.nombre || ' ' || coalesce(p.apellido, '')) AS nombre, date_part('year', age(current_date, p.fecha_nacimiento))::int AS edad,
      (SELECT a.nombre FROM clinico.paciente_seguros s JOIN finanzas.ars a ON a.id = s.ars_id WHERE s.paciente_id = p.id AND s.deleted_at IS NULL ORDER BY s.principal DESC, s.id DESC LIMIT 1) AS seguro
    FROM clinico.pacientes p WHERE p.deleted_at IS NULL AND ${ES_SU_TELEFONO('p')} ORDER BY p.activo DESC, p.id DESC LIMIT 5`, { d });
  // Cada médico ve solo sus citas, igual que en la Agenda (SEG-AG-013)
  const m = citas ? await medicoPropio(q) : 0, suyas = m ? ` AND (c.medico_id = :m OR EXISTS (SELECT 1 FROM agenda.cita_estudios z WHERE z.cita_id = c.id AND z.medico_id = :m AND z.deleted_at IS NULL))` : '';
  const lista = citas ? await sel<Cita>(`SELECT * FROM (SELECT x.*, row_number() OVER (PARTITION BY x.paciente_id, x.futura ORDER BY CASE WHEN x.futura THEN x.fecha END, x.fecha DESC) AS n FROM (
      SELECT c.id::int, c.fecha, coalesce(c.estado, 'pendiente') AS estado, c.paciente_id::int AS paciente_id, c.fecha >= now() - interval '1 hour' AND coalesce(c.estado, '') NOT IN ('cancelada', 'completada', 'no_show') AS futura,
        coalesce(nullif((SELECT string_agg(e.estudio, ', ' ORDER BY e.orden, e.id) FROM agenda.cita_estudios e WHERE e.cita_id = c.id AND e.deleted_at IS NULL), ''), nullif(c.estudio, ''), 'Cita') AS que,
        nullif(trim(coalesce(m.nombre, '') || ' ' || coalesce(m.apellido, '')), '') AS medico
      FROM agenda.citas c LEFT JOIN clinico.medicos m ON m.id = c.medico_id
      WHERE c.deleted_at IS NULL${suyas} AND (c.paciente_id = ANY(:ids::bigint[]) OR (c.paciente_id IS NULL AND ${ES_SU_TELEFONO('c', ['telefono'])}))) x) y WHERE n <= 3 ORDER BY fecha`, { ids: gente.map((g) => g.id), d, ...(m && { m }) }) : [];
  const de = (pid: number | null, futura: boolean) => lista.filter((x) => x.paciente_id === pid && x.futura === futura);
  const ultima = (pid: number) => { const u = de(pid, false).at(-1); return u ? limpia(u) : null; };
  return { citas, sueltas: de(null, true).map(limpia),
    pacientes: gente.map((g) => ({ ...g, ...(!verP && { edad: null, seguro: null }), proximas: citas ? de(g.id, true).map(limpia) : null, ultima: citas ? ultima(g.id) : null })) };
}
