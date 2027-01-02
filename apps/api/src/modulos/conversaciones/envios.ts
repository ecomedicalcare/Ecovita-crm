import type { EnvioChat } from '@ecovita/shared';
import { sel } from '@/lib/pg';
import { puede, type Quien } from '../agenda/comun';
import { medicoPropio } from '../agenda/propias';
import { sinEnlaceCita } from './formato';
import { CITA_SUYA, ES_SU_TELEFONO } from './hilo';

/**
 * Comunicación, ronda 3 (Carlos, 1-ene-2027) · Lo que Ecognia le envió solo al paciente (recordatorios, confirmaciones, cambios de cita),
 * para leerlo dentro de su conversación. Lo de las citas pide «Ver la agenda» y cada médico ve solo las suyas, igual que la ficha. De un
 * documento se dice que salió, nunca cuál ni su enlace. Lo que va al personal (resumen del día, avisos, pruebas) no sale aquí.
 */
export const DE_CITA: Record<string, string> = { confirmacion: 'Confirmación de la cita', confirmada: 'Confirmación de la cita', recordatorio: 'Recordatorio de la cita', cambio_cita: 'Cambio de la cita', cancelacion: 'Cita cancelada',
  cancelada: 'Cita cancelada', no_show: 'Aviso de que no asistió', agradecimiento: 'Agradecimiento por su visita', completada: 'Agradecimiento por su visita' };
const DOCUMENTOS = ['factura', 'certificado', 'pacs', 'evaluacion', 'indicacion'];
const DIAS = 90;
/** Sin enlaces: el de «Mi cita» deja cambiarla sin entrar. */
export const sinEnlaces = (t: string) => sinEnlaceCita(t).replace(/https?:\/\/\S*/gi, '[enlace]').trim();

type Fila = { id: number; tipo: string; canal: string; texto: string | null; malo: boolean; en: string; cita: number | null };
export function aEnvio(f: Fila): EnvioChat {
  const que = DE_CITA[f.tipo], canal = f.canal === 'sms' ? 'sms' as const : f.canal === 'whatsapp' ? 'whatsapp' as const : 'correo' as const;
  return { id: f.id, canal, que: que ?? 'Documento', texto: que && f.texto ? `${canal === 'correo' ? 'Asunto: ' : ''}${sinEnlaces(f.texto)}` : null, ok: !f.malo, en: f.en, cita: que ? f.cita : null };
}

export async function enviosDe(q: Quien, d: string): Promise<EnvioChat[]> {
  if (!d) return [];
  const citas = puede(q, 'puede_ver_citas'), m = citas ? await medicoPropio(q) : 0;
  const suTelefono = `right(regexp_replace(coalesce(n.telefono, ''), '\\D', '', 'g'), 10) = :d`;
  // El correo no lleva teléfono: se sabe de quién es por su cita
  const deCita = `n.tipo = ANY(:citas::text[]) AND c.id IS NOT NULL${m ? ` AND ${CITA_SUYA}` : ''} AND (${suTelefono} OR (n.canal = 'email' AND (${ES_SU_TELEFONO('c', ['telefono'])} OR ${ES_SU_TELEFONO('p')})))`;
  const l = await sel<Fila>(`SELECT n.id::int, n.tipo, n.canal, n.mensaje_enviado AS texto, lower(coalesce(n.estado, '')) IN ('error', 'fallido', 'failed') AS malo, n.fecha_envio AS en, n.cita_id::int AS cita
    FROM sistema.notificaciones_log n LEFT JOIN agenda.citas c ON c.id = n.cita_id AND c.deleted_at IS NULL LEFT JOIN clinico.pacientes p ON p.id = c.paciente_id AND p.deleted_at IS NULL
    WHERE n.deleted_at IS NULL AND n.fecha_envio > now() - interval '${DIAS} days' AND ((n.tipo = ANY(:documentos::text[]) AND ${suTelefono})${citas ? ` OR (${deCita})` : ''})
    ORDER BY n.fecha_envio DESC, n.id DESC LIMIT 100`, { d, documentos: DOCUMENTOS, ...(citas && { citas: Object.keys(DE_CITA) }), ...(m && { m }) });
  return l.map(aEnvio).reverse();
}
