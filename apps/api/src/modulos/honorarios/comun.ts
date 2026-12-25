import { createHash } from 'node:crypto';
import { HttpError } from '@/lib/http';
import { exigir, hoyRD, type Quien } from '../nomina/comun';

/**
 * Lo común de Honorarios (hon-1, H11): ver con puede_ver_honorarios (en la ruta) y cambiar con puede_gestionar_honorarios.
 * Las cifras de honorarios no las ve quien solo ve Nómina.
 */
export const M = 'honorarios';
/** Enlace privado al médico (hon-3b2): días que vale, forma del correo y huella que se guarda en vez del enlace. */
export const DIAS_ENLACE = 7, CORREO_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const huellaEnlace = (t: string) => createHash('sha256').update(t).digest('hex');
export const exigirGestionar = (q: Quien) =>
  exigir(q, 'puede_gestionar_honorarios', 'Solo quien gestiona los honorarios puede cambiar acuerdos y reglas.');

/** Las columnas de una regla, con el nombre de a qué se aplica. */
export const COLUMNAS_REGLA = `r.id::int, r.medico_id::int, r.alcance, r.especialidad_id::int, r.categoria_id::int, r.item_id::int, r.rol, r.modelo,
  r.porcentaje::float8 AS porcentaje, r.fijo::float8 AS fijo, r.descontar_insumos, to_char(r.desde, 'YYYY-MM-DD') AS desde, to_char(r.hasta, 'YYYY-MM-DD') AS hasta,
  CASE r.alcance WHEN 'todo' THEN 'Todo' WHEN 'especialidad' THEN e.nombre WHEN 'familia' THEN f.nombre ELSE i.nombre END AS objeto`;
export const UNIONES_REGLA = `LEFT JOIN clinico.especialidades e ON e.id = r.especialidad_id LEFT JOIN finanzas.item_categorias f ON f.id = r.categoria_id
  LEFT JOIN finanzas.items i ON i.id = r.item_id`;
export const COLUMNAS_ACUERDO = `a.id::int, a.medico_id::int, a.cobra, a.persona, a.rnc, a.emite_comprobante, a.tramos, a.minimo_mes::float8 AS minimo_mes,
  a.notas, to_char(a.desde, 'YYYY-MM-DD') AS desde, to_char(a.hasta, 'YYYY-MM-DD') AS hasta`;

/** H6: una versión nueva no puede empezar antes que la vigente (lo de antes queda como se pactó). */
export function exigirFecha(nueva: string, vigente: string | null) {
  if (vigente && nueva < vigente) throw new HttpError(409, `Ya hay una versión desde el ${vigente}: la nueva tiene que empezar ese día o después.`, 'desde');
}
export { hoyRD };
