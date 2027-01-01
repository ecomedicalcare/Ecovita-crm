import { registrarLog } from '../perfil/registro';
import type { Peticion } from './registro';

/**
 * Quién abrió el expediente de un paciente (Nivel 6 de la auditoría de seguridad, aprobado por Carlos el 1-ene-2027).
 * Se anota desde el servidor cuando la lectura salió bien, una vez cada 10 minutos por persona y registro, para que
 * recargar no llene la bitácora. La descripción lleva el número del registro, nunca el nombre del paciente.
 */
const QUE = {
  ficha_ver: ['pacientes', 'Ficha del paciente'],
  historia_ver: ['historia_clinica', 'Historia clínica'],
  consulta_ver: ['historia_clinica', 'Consulta'],
  evaluacion_ver: ['evaluacion_medica', 'Evaluación médica'],
  evaluacion_pdf_datos: ['evaluacion_medica', 'Datos del PDF de la evaluación'],
  nota_ver: ['notas_evolucion', 'Nota de evolución'],
  documentos_ver: ['indicaciones', 'Documentos médicos del paciente'],
  documento_ver: ['indicaciones', 'Documento médico'],
} as const;
export type VistaClinica = keyof typeof QUE;

const DIEZ_MIN = 10 * 60 * 1000;
const vistos = new Map<string, number>();

export async function anotarVista(uid: number, accion: VistaClinica, ref: number, p: Peticion, ahora = Date.now()): Promise<void> {
  const k = `${uid}:${accion}:${ref}`;
  if (!ref || (vistos.get(k) ?? 0) > ahora - DIEZ_MIN) return;
  vistos.set(k, ahora);
  if (vistos.size > 5000) for (const [c, t] of vistos) if (t < ahora - DIEZ_MIN) vistos.delete(c);
  const [modulo, nombre] = QUE[accion];
  await registrarLog(uid, accion, modulo, `${nombre} #${ref}: abrió`, p, { referencia: ref });
}

/** Lee y, si salió bien, anota la vista. `ref` saca el número del registro de lo leído. */
export async function leerYAnotar<T>(uid: number, accion: VistaClinica, p: Peticion, leer: Promise<T>, ref: (d: T) => number): Promise<T> {
  const d = await leer;
  await anotarVista(uid, accion, ref(d), p);
  return d;
}
