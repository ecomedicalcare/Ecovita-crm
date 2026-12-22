import { ej, uno, type Cliente } from '@/lib/pg';
import { numeroEstudio } from '../pacs/estudio/numero';
import { codigoNuevo } from '../evaluaciones/guardar';

/**
 * fin-13b · El registro clínico de cada orden, en la misma transacción que la orden (I1):
 * - imagen → estudio PACS «solicitado» (si su subcategoría tiene modalidad);
 * - evaluación → evaluación médica «solicitada», una por orden (D5; índice de 082);
 * - consulta, certificado y laboratorio → solo la orden: su registro lo abre el médico (13g).
 * Si la cita ya tenía su estudio o su evaluación sin orden (creados antes de fin-13), se adopta en vez de duplicarlo.
 */
const MODALIDADES = ['ECO', 'RX', 'TAC', 'RMN', 'OTR'];

export interface Registro { tipo: 'pacs' | 'evaluacion'; codigo: string; adoptado: boolean }
export interface OrdenNueva { id: number; servicio: string; paciente: number; cita: number | null; item: number; ce: number | null; medico: number | null; uid: number }

export async function registroDeOrden(t: Cliente, o: OrdenNueva): Promise<Registro | null> {
  if (o.servicio === 'imagen') return estudioPacs(t, o);
  if (o.servicio === 'evaluacion') return evaluacion(t, o);
  return null;
}

async function estudioPacs(t: Cliente, o: OrdenNueva): Promise<Registro | null> {
  if (o.cita) {
    const ya = await uno<{ n: string }>(`UPDATE pacs.estudios SET orden_id = :o, actualizado_en = now() WHERE id = (SELECT id FROM pacs.estudios
        WHERE cita_id = :c AND item_id = :i AND orden_id IS NULL AND deleted_at IS NULL ORDER BY id LIMIT 1) RETURNING numero_estudio AS n`, { o: o.id, c: o.cita, i: o.item }, t);
    if (ya) return { tipo: 'pacs', codigo: ya.n, adoptado: true };
  }
  const x = await uno<{ mod: string; nombre: string; mapeo: boolean }>(`SELECT upper(btrim(coalesce(sc.pacs_modalidad, ''))) AS mod, i.mapeo_region IS NOT NULL AS mapeo,
      coalesce((SELECT nullif(btrim(ce.estudio), '') FROM agenda.cita_estudios ce WHERE ce.id = :ce), i.nombre, 'Estudio') AS nombre
    FROM finanzas.items i LEFT JOIN finanzas.item_subcategorias sc ON sc.id = i.subcategoria_id WHERE i.id = :i`, { i: o.item, ce: o.ce }, t);
  // sin modalidad PACS: la orden queda y el estudio se abre a mano (13g); map-2b: el mapeo va dentro de su estudio Doppler
  if (!x || x.mapeo || !MODALIDADES.includes(x.mod)) return null;
  const num = await numeroEstudio(x.mod, t);
  await ej(`INSERT INTO pacs.estudios (numero_estudio, paciente_id, cita_id, item_id, orden_id, medico_solicitante_texto, modalidad, tipo_estudio, region_anatomica,
      indicacion_clinica, urgente, estado, prioridad, fecha_solicitud, equipo_utilizado, notas_tecnico, creado_por, creado_en, actualizado_en)
    VALUES (:num, :pac, :c, :i, :o, '', :mod, :tipo, '', '', false, 'solicitado', 'normal', now(), '', '', :u, now(), now())`,
  { num, pac: o.paciente, c: o.cita, i: o.item, o: o.id, mod: x.mod, tipo: x.nombre.slice(0, 250), u: o.uid || null }, t);
  return { tipo: 'pacs', codigo: num, adoptado: false };
}

async function evaluacion(t: Cliente, o: OrdenNueva): Promise<Registro> {
  if (o.cita) {
    const ya = await uno<{ n: string }>(`UPDATE clinico.evaluaciones SET orden_id = :o WHERE id = (SELECT id FROM clinico.evaluaciones
        WHERE cita_id = :c AND orden_id IS NULL AND deleted_at IS NULL ORDER BY id LIMIT 1) RETURNING codigo AS n`, { o: o.id, c: o.cita }, t);
    if (ya) return { tipo: 'evaluacion', codigo: ya.n, adoptado: true };
  }
  const x = await uno<{ med: number | null; emp: number | null }>(`SELECT coalesce(:m::bigint, (SELECT medico_id FROM agenda.citas WHERE id = :c))::int AS med,
      (SELECT empresa_id::int FROM clinico.pacientes WHERE id = :p) AS emp`, { m: o.medico, c: o.cita, p: o.paciente }, t);
  const codigo = await codigoNuevo(t);
  await ej(`INSERT INTO clinico.evaluaciones (codigo, paciente_id, cita_id, orden_id, empresa_id, medico_firma_id, medico_usuario_id, estado, creado_por, creado_en)
    VALUES (:codigo, :p, :c, :o, :emp, :med, :u, 'solicitada', :u, now())`, { codigo, p: o.paciente, c: o.cita, o: o.id, emp: x?.emp ?? null, med: x?.med ?? null, u: o.uid || null }, t);
  return { tipo: 'evaluacion', codigo, adoptado: false };
}
