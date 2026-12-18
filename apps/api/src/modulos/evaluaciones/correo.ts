import { TEXTO_CLINICO, rutaValidar } from '@ecovita/shared';
import { uno } from '@/lib/pg';
import { cfgTexto } from '../acceso/config';
import { baseUrl } from '../docmed/envio';
import { textoModal } from '../correos-motor/modal';
import { err, s } from './comun';

/**
 * doc-5c (C2, aprobado por Carlos el 18-dic-2026): el texto con el que abre el modal «Enviar al paciente» de una
 * evaluación. Con la plantilla publicada en Plantillas › Correos sale su texto; si no, el de siempre. Se puede cambiar
 * en cada envío.
 */
type I = Record<string, unknown>;
const rellenar = (t: string, v: Record<string, string>) => t.replace(/\{(\w+)\}/g, (m, k: string) => v[k] ?? m);

/** Las variables del texto de hoy y el enlace de verificación (va en el botón «Verificar mi evaluación», C4). */
export async function varsEval(e: I, origen: string): Promise<Record<string, string>> {
  return { nombre: s(e.pn), paciente: `${s(e.pn)} ${s(e.pa)}`.trim(), codigo: s(e.codigo), clinica: await cfgTexto('clinic_name', 'Ecognia'),
    telefono: await cfgTexto('clinic_phone', ''), enlace: s(e.qr_token) ? `${baseUrl(origen)}${rutaValidar('evaluacion', s(e.qr_token))}` : '' };
}

export async function textoCorreoEval(id: number, origen: string) {
  const e = await uno<I>(`SELECT e.codigo, e.qr_token, p.nombre AS pn, coalesce(p.apellido, '') AS pa FROM clinico.evaluaciones e
    JOIN clinico.pacientes p ON p.id = e.paciente_id WHERE e.id = :id AND e.deleted_at IS NULL`, { id });
  if (!e) throw err('Evaluación no encontrada.', 404, 'no_encontrado');
  const v = await varsEval(e, origen), pub = await textoModal('evaluacion', v), t = TEXTO_CLINICO.evaluacion;
  return pub ? { asunto: pub.asunto, cuerpo: pub.cuerpo } : { asunto: rellenar(t.asunto, v), cuerpo: rellenar(t.cuerpo, v) };
}
