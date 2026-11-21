import type { ModalidadPacs, OpcionesPacs, PacienteBuscaPacs } from '@ecovita/shared';
import { MODALIDADES_PACS } from '@ecovita/shared';
import { sel } from '@/lib/pg';
import { cfgTexto } from '../acceso/config';
import { EDAD, puede, sinTildes, vigenciaMeses, type Quien } from './comun';

/**
 * Lo que necesita la pantalla (permisos, médicos activos, vista por defecto, vigencia y catálogo de tipos de estudio)
 * y el buscador de pacientes de «Nuevo estudio» (get_paciente, get_medicos y get_catalogo_estudios del CRM).
 */
export async function opciones(q: Quien): Promise<OpcionesPacs> {
  const medicos = await sel<OpcionesPacs['medicos'][number]>(`SELECT m.id::int, m.nombre, coalesce(m.apellido, '') AS apellido, m.sexo,
      coalesce((SELECT e.nombre FROM clinico.especialidades e WHERE e.id = m.especialidad_id), '') AS especialidad, coalesce(m.subespecialidad, '') AS subespecialidad
    FROM clinico.medicos m WHERE coalesce(m.activo, true) AND m.deleted_at IS NULL ORDER BY m.apellido, m.nombre`);
  const tipos: Partial<Record<ModalidadPacs, string[]>> = {};
  for (const r of await sel<{ m: string; nombre: string }>(`SELECT upper(trim(sc.pacs_modalidad)) AS m, i.nombre FROM finanzas.items i
      JOIN finanzas.item_subcategorias sc ON sc.id = i.subcategoria_id
      WHERE coalesce(i.estatus, 'activo') = 'activo' AND i.deleted_at IS NULL AND coalesce(trim(sc.pacs_modalidad), '') <> '' ORDER BY 1, i.nombre`).catch(() => [])) {
    if ((MODALIDADES_PACS as readonly string[]).includes(r.m)) (tipos[r.m as ModalidadPacs] ??= []).push(r.nombre);
  }
  return {
    perm: { crear: puede(q, 'puede_crear_pacs'), editar: puede(q, 'puede_editar_pacs'), informar: puede(q, 'puede_informar_pacs'),
      eliminar: puede(q, 'puede_eliminar_pacs'), config: puede(q, 'puede_configurar_sistema'), papelera: puede(q, 'puede_ver_papelera') },
    medicos, vistaDefecto: (await cfgTexto('pacs_lista_vista', 'paciente')) === 'estudio' ? 'estudio' : 'paciente', vigenciaMeses: await vigenciaMeses(), tipos,
  };
}

/** Buscar paciente activo por nombre (ambos órdenes, sin tildes), cédula, pasaporte o código; 12. */
export async function pacientes(texto: string, pacId = 0): Promise<{ resultados: PacienteBuscaPacs[] }> {
  const COLS = `p.id::int, p.nombre, coalesce(p.apellido, '') AS apellido, coalesce(p.cedula, '') AS cedula, coalesce(p.pasaporte, '') AS pasaporte, coalesce(p.sexo, '') AS sexo, ${EDAD} AS edad`;
  const W = 'coalesce(p.activo, true) AND p.deleted_at IS NULL';
  if (pacId) return { resultados: await sel<PacienteBuscaPacs>(`SELECT ${COLS} FROM clinico.pacientes p WHERE p.id = :id AND ${W}`, { id: pacId }) };
  const b = texto.trim();
  if (b.length < 2) return { resultados: [] };
  return { resultados: await sel<PacienteBuscaPacs>(`SELECT ${COLS} FROM clinico.pacientes p WHERE ${W} AND (sistema.sin_tildes(p.nombre || ' ' || coalesce(p.apellido, '')) LIKE :q
      OR sistema.sin_tildes(coalesce(p.apellido, '') || ' ' || p.nombre) LIKE :q OR p.cedula ILIKE :qd OR p.pasaporte ILIKE :qd OR p.codigo ILIKE :qd)
    ORDER BY p.apellido, p.nombre LIMIT 12`, { q: `%${sinTildes(b)}%`, qd: `%${b}%` }) };
}
