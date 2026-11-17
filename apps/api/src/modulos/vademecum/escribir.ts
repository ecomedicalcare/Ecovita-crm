import { ej, uno } from '@/lib/pg';
import { HttpError } from '@/lib/http';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { duplicado } from './leer';

/** Escrituras del Vademécum (crear_medicamento, editar_medicamento, eliminar/reactivar_medicamento). Todo en la bitácora. */
export const txt = (v: unknown, max: number) => String(v ?? '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim().slice(0, max);
const largo = (v: unknown) => String(v ?? '').replace(/<[^>]*>/g, '').trim().slice(0, 5000);
const si = (v: unknown) => v === true || v === 1 || (typeof v === 'string' && !['', '0', 'false', 'no'].includes(v.toLowerCase()));
export const CAMPOS = ['nombre_comercial', 'principio_activo', 'concentracion', 'forma_farmaceutica', 'laboratorio', 'categoria', 'dosis_usual', 'indicaciones',
  'contraindicaciones', 'reacciones_adversas', 'via_usual', 'frecuencia_usual', 'duracion_usual', 'es_controlado', 'requiere_receta'] as const;

/** Campos del formulario → valores limpios (un controlado SIEMPRE lleva receta). */
export function campos(i: Record<string, unknown>) {
  const f = {
    nombre_comercial: txt(i.nombre_comercial, 200), principio_activo: txt(i.principio_activo, 200), concentracion: txt(i.concentracion, 100),
    forma_farmaceutica: txt(i.forma_farmaceutica, 60), laboratorio: txt(i.laboratorio, 150), categoria: txt(i.categoria, 100), dosis_usual: txt(i.dosis_usual, 200),
    indicaciones: largo(i.indicaciones), contraindicaciones: largo(i.contraindicaciones), reacciones_adversas: largo(i.reacciones_adversas),
    via_usual: txt(i.via_usual, 40), frecuencia_usual: txt(i.frecuencia_usual, 80), duracion_usual: txt(i.duracion_usual, 80),
    es_controlado: si(i.es_controlado), requiere_receta: si(i.requiere_receta),
  };
  if (f.es_controlado) f.requiere_receta = true;
  return f;
}
const nul = (f: ReturnType<typeof campos>) => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, v === '' ? null : v]));

export async function guardar(uid: number, i: Record<string, unknown>, p: Peticion) {
  const f = campos(i);
  if (!f.nombre_comercial || !f.principio_activo) throw new HttpError(400, 'Nombre comercial y principio activo son obligatorios.', 'validacion');
  const id = Number(i.id) || 0;
  const d = await duplicado(f.nombre_comercial, f.concentracion, id);
  if (d) throw new HttpError(409, `Ya existe «${d.nombre_comercial}${d.concentracion ? ` ${d.concentracion}` : ''}» en el Vademécum${d.activo ? '.' : ' (desactivado: puedes reactivarlo).'}`, 'duplicado');
  const v = nul(f);
  if (!id) {
    const r = await uno<{ id: number }>(`INSERT INTO documentos.medicamentos (${CAMPOS.join(', ')}, activo, creado_en, fecha_actualizacion)
      VALUES (${CAMPOS.map((c) => `:${c}`).join(', ')}, true, now(), now()) RETURNING id::int`, v);
    await registrarLog(uid, 'crear', 'vademecum', `Medicamento '${f.nombre_comercial}' creado en Vademécum`, p, { referencia: r!.id });
    return { ok: true, id: r!.id, msg: `Medicamento «${f.nombre_comercial}» agregado al Vademécum.` };
  }
  const n = await ej(`UPDATE documentos.medicamentos SET ${CAMPOS.map((c) => `${c} = :${c}`).join(', ')}, fecha_actualizacion = now() WHERE id = :id AND deleted_at IS NULL`, { ...v, id });
  if (!n) throw new HttpError(404, 'Medicamento no encontrado.', 'no_encontrado');
  await registrarLog(uid, 'editar', 'vademecum', `Medicamento ID ${id} actualizado`, p, { referencia: id });
  return { ok: true, id, msg: 'Medicamento actualizado correctamente.' };
}

/** Desactivar (deja de salir al recetar; las recetas anteriores se conservan) o reactivar. */
export async function estado(uid: number, i: Record<string, unknown>, activo: boolean, p: Peticion) {
  const id = Number(i.id) || 0;
  if (!id) throw new HttpError(400, 'ID inválido.', 'validacion');
  const n = await ej(`UPDATE documentos.medicamentos SET activo = :a, fecha_actualizacion = now() WHERE id = :id AND deleted_at IS NULL AND coalesce(activo, true) <> :a`, { id, a: activo });
  if (!n) throw new HttpError(400, activo ? 'El medicamento ya estaba activo.' : 'El medicamento ya estaba desactivado.', 'sin_cambio');
  await registrarLog(uid, activo ? 'reactivar' : 'eliminar', 'vademecum', `Medicamento ID ${id} ${activo ? 'reactivado' : 'desactivado'}`, p, { referencia: id });
  return { ok: true, msg: activo ? 'Medicamento reactivado: vuelve a aparecer en las recetas.' : 'Medicamento desactivado: ya no aparece al recetar (las recetas anteriores se conservan).' };
}
