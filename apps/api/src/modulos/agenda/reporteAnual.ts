import { sel } from '@/lib/pg';
import { cfgTexto } from '../acceso/config';
import { fechaSql, hoyRd, nombreMedico } from './comun';

/**
 * Datos del «Reporte anual offline» (exportar-anual.php): todas las citas del año con su médico, método de pago, cuenta
 * destino y el detalle de estudios. La web los mete en un solo archivo .html que funciona sin internet.
 */
export async function reporteAnual(anio: number) {
  const y = anio >= 2000 && anio <= 2100 ? anio : Number(hoyRd().slice(0, 4));
  const filas = await sel<Record<string, unknown>>(`SELECT c.id, c.nombre, c.estudio, ${fechaSql('c.fecha')} AS fecha, c.estado, c.cedula_pasaporte, c.costo_final,
      m.nombre AS med_nombre, m.apellido AS med_apellido, m.sexo AS med_sexo, tp.nombre AS metodo, coalesce(cch.nombre, bk.nombre_banco) AS cuenta
    FROM agenda.citas c LEFT JOIN clinico.medicos m ON m.id = c.medico_id
    LEFT JOIN contabilidad.tipos_pago tp ON tp.id = c.metodo_pago_id
    LEFT JOIN contabilidad.caja_chica cch ON c.cuenta_destino_tipo = 'caja' AND cch.id = c.caja_destino_id
    LEFT JOIN contabilidad.bancos bk ON c.cuenta_destino_tipo = 'banco' AND bk.id = c.banco_destino_id
   WHERE c.deleted_at IS NULL AND c.fecha::date BETWEEN :d AND :h ORDER BY c.fecha, c.id`, { d: `${y}-01-01`, h: `${y}-12-31` });
  // (El médico va con alias: antes «m.nombre» pisaba el nombre del paciente en la fila y el reporte salía con el médico.)
  const ids = filas.map((f) => Number(f.id));
  const est = ids.length ? await sel<{ cita_id: number; estudio: string; costo: number }>(
    'SELECT cita_id, estudio, coalesce(costo, 0)::float8 AS costo FROM agenda.cita_estudios WHERE deleted_at IS NULL AND cita_id = ANY(:ids) ORDER BY orden, id', { ids }) : [];
  const por = new Map<number, { estudio: string; costo: number }[]>();
  for (const e of est) por.set(Number(e.cita_id), [...(por.get(Number(e.cita_id)) ?? []), { estudio: e.estudio, costo: Number(e.costo) }]);
  return {
    anio: y, clinica: (await cfgTexto('clinic_nombre_com', '')) || (await cfgTexto('clinic_name', '')) || 'Clínica',
    citas: filas.map((c) => ({
      id: Number(c.id), nombre: (c.nombre as string) ?? '', estudio: (c.estudio as string) ?? null, fecha: String(c.fecha), estado: String(c.estado ?? ''),
      cedula: (c.cedula_pasaporte as string) ?? null, costo: c.costo_final == null ? null : Number(c.costo_final), medico: nombreMedico({ nombre: c.med_nombre, apellido: c.med_apellido, sexo: c.med_sexo }),
      metodo_pago: (c.metodo as string) ?? null, cuenta_destino: (c.cuenta as string) ?? null, estudios: por.get(Number(c.id)) ?? [],
    })),
  };
}
