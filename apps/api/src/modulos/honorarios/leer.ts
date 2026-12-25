import type { AcuerdoHonorario, DatosHonorarios, HistorialHonorarios, MedicoHonorarios, ReglaHonorarioFila } from '@ecovita/shared';
import { sel } from '@/lib/pg';
import { idDe, puede, type Quien } from '../nomina/comun';
import { medicoArs } from './ars';
import { COLUMNAS_ACUERDO, COLUMNAS_REGLA, UNIONES_REGLA, hoyRD } from './comun';

/** Honorarios › Acuerdos (hon-1a): la tabla de la clínica, cada médico con su acuerdo y sus excepciones, y los catálogos. */
export async function verHonorarios(q: Quien): Promise<DatosHonorarios> {
  // Vigentes y las que empiezan después: «hasta» abierto o todavía no vencido
  const vigente = `r.deleted_at IS NULL AND (r.hasta IS NULL OR r.hasta >= :hoy::date)`;
  const hoy = hoyRD();
  const [reglas, medicos, acuerdos, especialidades, familias, servicios, ars, medico_ars] = await Promise.all([
    sel<ReglaHonorarioFila>(`SELECT ${COLUMNAS_REGLA} FROM nomina.honorario_reglas r ${UNIONES_REGLA} WHERE ${vigente}
      ORDER BY r.medico_id NULLS FIRST, array_position(ARRAY['servicio','familia','especialidad','todo'], r.alcance), objeto, r.rol, r.desde`, { hoy }),
    sel<{ medico_id: number; nombre: string; especialidad_id: number | null; especialidad: string | null }>(`SELECT m.id::int AS medico_id,
        trim(m.nombre || ' ' || coalesce(m.apellido, '')) AS nombre, m.especialidad_id::int, e.nombre AS especialidad
      FROM clinico.medicos m LEFT JOIN clinico.especialidades e ON e.id = m.especialidad_id
      WHERE m.deleted_at IS NULL AND m.activo ORDER BY m.nombre, m.apellido`),
    sel<AcuerdoHonorario>(`SELECT ${COLUMNAS_ACUERDO} FROM nomina.honorario_acuerdos a WHERE a.deleted_at IS NULL AND a.hasta IS NULL`),
    sel<{ id: number; nombre: string }>(`SELECT id::int, nombre FROM clinico.especialidades WHERE activo ORDER BY orden, nombre`),
    sel<{ id: number; nombre: string }>(`SELECT id::int, nombre FROM finanzas.item_categorias WHERE deleted_at IS NULL AND activo ORDER BY orden, nombre`),
    sel<{ id: number; nombre: string; categoria_id: number | null }>(`SELECT id::int, nombre, categoria_id::int FROM finanzas.items
      WHERE deleted_at IS NULL AND activo AND tipo_item <> 'producto' ORDER BY nombre`),
    sel<{ id: number; nombre: string }>(`SELECT id::int, nombre FROM finanzas.ars WHERE deleted_at IS NULL AND activa ORDER BY nombre`),
    medicoArs(),
  ]);
  const clinica = reglas.filter((r) => r.medico_id === null);
  const excepciones = reglas.filter((r) => r.medico_id !== null);
  const filas: MedicoHonorarios[] = medicos.map((m) => {
    const acuerdo = acuerdos.find((a) => a.medico_id === m.medico_id) ?? null;
    const n = excepciones.filter((r) => r.medico_id === m.medico_id).length;
    return { ...m, acuerdo, excepciones: n, estado: acuerdo && !acuerdo.cobra ? 'no_cobra' : acuerdo || n ? 'propio' : 'clinica' };
  });
  return { clinica, medicos: filas, excepciones, especialidades, familias, servicios, ars, medico_ars, editar: puede(q, 'puede_gestionar_honorarios'), hoy };
}

/** H6: todas las versiones de un médico (o de la tabla de la clínica con medico=0), de la más nueva a la más vieja. */
export async function historialHonorarios(s: URLSearchParams): Promise<HistorialHonorarios> {
  const med = s.get('medico') === '0' ? null : idDe(s.get('medico'), 'medico');
  const [acuerdos, reglas] = await Promise.all([
    med ? sel<AcuerdoHonorario>(`SELECT ${COLUMNAS_ACUERDO} FROM nomina.honorario_acuerdos a WHERE a.deleted_at IS NULL AND a.medico_id = :m ORDER BY a.desde DESC`, { m: med }) : [],
    sel<ReglaHonorarioFila>(`SELECT ${COLUMNAS_REGLA} FROM nomina.honorario_reglas r ${UNIONES_REGLA}
      WHERE r.deleted_at IS NULL AND r.medico_id IS NOT DISTINCT FROM :m ORDER BY r.desde DESC, r.id DESC LIMIT 200`, { m: med }),
  ]);
  return { acuerdos, reglas };
}
