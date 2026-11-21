import { VARIABLES_CORREO_EMPRESA, rellenarVars, tienePermiso } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { ej, sel, tx, uno } from '@/lib/pg';
import { cfgTexto } from '../acceso/config';
import type { Peticion } from '../acceso/registro';
import { correo } from '../agenda/avisos/canales';
import { registrarLog } from '../perfil/registro';
import type { Quien } from './acceso';

/**
 * Plantillas de correo a empresas (empresas-2; configuracion-actions.php › listar/guardar/predeterminar/eliminar/probar
 * _plantilla_correo_empresa, Configuraciones › Notificaciones del CRM). Las usan Empresas, el Reporte de salud y
 * Evaluación médica › Enviar a empresas. Permiso: puede_cfg_notificaciones (el mismo del CRM). Eliminar = papelera.
 */
type Fila = Record<string, unknown>;
const s = (v: unknown) => (v == null ? '' : String(v));
const exigir = (q: Quien) => {
  if (!tienePermiso(q.claims.permisos, q.claims.rol, 'puede_cfg_notificaciones')) throw new HttpError(403, 'Solo quien configura las notificaciones gestiona las plantillas de correo.', 'sin_permiso');
};

export async function listarPlantillas(q: Quien) {
  exigir(q);
  const plantillas = (await sel<Fila>(`SELECT id::int, nombre, asunto, cuerpo, coalesce(adjuntar_reporte, false) AS adjuntar_reporte,
      coalesce(adjuntar_evaluaciones, false) AS adjuntar_evaluaciones, coalesce(es_predeterminada, false) AS es_predeterminada, coalesce(activo, true) AS activo
    FROM ocupacional.plantillas_correo WHERE deleted_at IS NULL ORDER BY es_predeterminada DESC NULLS LAST, nombre`));
  return { plantillas, variables: VARIABLES_CORREO_EMPRESA, admin_email: await cfgTexto('clinic_email', '') };
}

export async function guardarPlantilla(q: Quien, c: Fila, p: Peticion) {
  exigir(q);
  const id = Number(c.id) || 0, nombre = s(c.nombre).trim().slice(0, 80), asunto = s(c.asunto).trim().slice(0, 200);
  const cuerpo = s(c.cuerpo).replace(/\r\n/g, '\n').trim().slice(0, 8000);
  const rep = c.adjuntar_reporte === true, ev = c.adjuntar_evaluaciones === true, pre = c.es_predeterminada === true, act = c.activo !== false;
  if (!nombre || !asunto || !cuerpo) throw new HttpError(400, 'Nombre, asunto y mensaje son obligatorios.', 'datos');
  if (pre && !act) throw new HttpError(400, 'La plantilla predeterminada debe estar activa.', 'datos');
  const v = { nombre, asunto, cuerpo, rep, ev, pre, act, id, yo: q.uid };
  const nuevo = await tx(async (t) => {
    const r = id
      ? await uno<{ id: number }>(`UPDATE ocupacional.plantillas_correo SET nombre = :nombre, asunto = :asunto, cuerpo = :cuerpo, adjuntar_reporte = :rep,
          adjuntar_evaluaciones = :ev, es_predeterminada = :pre, activo = :act, actualizado_en = now() WHERE id = :id AND deleted_at IS NULL RETURNING id::int`, v, t)
      : await uno<{ id: number }>(`INSERT INTO ocupacional.plantillas_correo (nombre, asunto, cuerpo, adjuntar_reporte, adjuntar_evaluaciones, es_predeterminada, activo, creado_por, creado_en)
          VALUES (:nombre, :asunto, :cuerpo, :rep, :ev, :pre, :act, :yo, now()) RETURNING id::int`, v, t);
    if (!r) throw new HttpError(404, 'Plantilla no encontrada.', 'no_encontrado');
    if (pre) await ej('UPDATE ocupacional.plantillas_correo SET es_predeterminada = false WHERE id <> :id', { id: r.id }, t); // solo una predeterminada
    return r.id;
  });
  await registrarLog(q.uid, 'guardar', 'configuracion', `Plantilla de correo a empresas: ${nombre}`, p, { referencia: nuevo });
  return { id: nuevo, mensaje: id ? 'Plantilla actualizada.' : 'Plantilla agregada.' };
}

export async function predeterminarPlantilla(q: Quien, id: number, p: Peticion) {
  exigir(q);
  const r = await uno<{ nombre: string }>(`UPDATE ocupacional.plantillas_correo SET es_predeterminada = true, activo = true WHERE id = :id AND deleted_at IS NULL RETURNING nombre`, { id });
  if (!r) throw new HttpError(404, 'Plantilla no encontrada.', 'no_encontrado');
  await ej('UPDATE ocupacional.plantillas_correo SET es_predeterminada = false WHERE id <> :id', { id });
  await registrarLog(q.uid, 'guardar', 'configuracion', `Plantilla predeterminada de correo a empresas: ${r.nombre}`, p, { referencia: id });
  return { mensaje: `«${r.nombre}» es ahora la predeterminada.` };
}

export async function eliminarPlantilla(q: Quien, id: number, p: Peticion) {
  exigir(q);
  const r = await uno<{ nombre: string }>(`UPDATE ocupacional.plantillas_correo SET deleted_at = now(), deleted_by = :yo, es_predeterminada = false
    WHERE id = :id AND deleted_at IS NULL RETURNING nombre`, { id, yo: q.uid });
  if (!r) throw new HttpError(404, 'Plantilla no encontrada.', 'no_encontrado');
  await registrarLog(q.uid, 'eliminar', 'configuracion', `Plantilla de correo a empresas eliminada: ${r.nombre}`, p, { referencia: id });
  return { mensaje: 'Plantilla eliminada.' };
}

/** Prueba: la plantilla con datos de ejemplo, al correo de la clínica (o al que se indique). */
export async function probarPlantilla(q: Quien, c: Fila, p: Peticion) {
  exigir(q);
  const para = s(c.para).trim() || (await cfgTexto('clinic_email', ''));
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(para)) throw new HttpError(400, 'Escribe un correo para la prueba (o configura el de la clínica).', 'correo');
  const vars = { empresa: 'Empresa de ejemplo, S.R.L.', contacto: 'Ana Pérez', cargo_contacto: 'Encargada de RR. HH.', clinica: await cfgTexto('clinic_name', 'ECOMEDICC'),
    telefono_clinica: await cfgTexto('clinic_phone', ''), fecha: new Date().toLocaleDateString('es-DO'), periodo: 'del 01/01 al 31/01', total_evaluaciones: '25', total_evaluados: '25' };
  const asunto = `[Prueba] ${rellenarVars(s(c.asunto), vars)}`.slice(0, 200), cuerpo = rellenarVars(s(c.cuerpo), vars).slice(0, 8000);
  const r = await correo(para, 'Prueba', asunto, `<div style="font:14px/1.6 Arial,sans-serif">${cuerpo.replace(/[<>&]/g, (x) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' })[x]!).replace(/\n/g, '<br>')}</div>`, cuerpo);
  await registrarLog(q.uid, 'probar', 'configuracion', `Prueba de plantilla de correo a empresas a ${para}: ${r.ok ? 'OK' : r.error}`, p);
  if (!r.ok) throw new HttpError(422, `No se pudo enviar la prueba: ${r.error ?? 'error'}`, 'envio');
  return { mensaje: `Prueba enviada a ${para}.` };
}
