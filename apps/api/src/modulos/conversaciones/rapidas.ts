import { HttpError } from '@/lib/http';
import { ej } from '@/lib/pg';
import { cfgTexto, recargarConfig } from '../acceso/config';
import type { Peticion } from '../acceso/registro';
import { puede, type Quien } from '../agenda/comun';
import { registrarLog } from '../perfil/registro';

/**
 * Respuestas rápidas de Conversaciones (tanda L de la auditoría de la Agenda, 29-dic-2026): frases que se ponen en la
 * respuesta con un toque. Son de la clínica (las mismas para todos) y las cambia quien configura el Asistente IA.
 */
const CLAVE = 'chat_respuestas_rapidas';
const MAX = 12;
export const PREDETERMINADAS = [
  'Buenos días, gracias por escribirnos. ¿En qué le podemos ayudar?',
  'Con gusto le ayudo a agendar. ¿Qué estudio necesita y qué día le conviene?',
  'Su cita quedó confirmada. Le esperamos 15 minutos antes, con su cédula y su seguro.',
  'Para ese estudio debe venir en ayunas de 8 horas.',
];

export async function respuestasRapidas(q: Quien) {
  const v = (await cfgTexto(CLAVE, '')).split('\n').map((x) => x.trim()).filter(Boolean);
  return { respuestas: v.length ? v.slice(0, MAX) : PREDETERMINADAS, editar: puede(q, 'puede_cfg_asistente') };
}

export async function guardarRapidas(q: Quien, i: unknown, p: Peticion) {
  if (!puede(q, 'puede_cfg_asistente')) throw new HttpError(403, 'Cambiar las respuestas rápidas pide «Asistente IA y permisos» en Configuraciones.', 'permiso');
  const lista = Array.isArray((i as { respuestas?: unknown })?.respuestas) ? ((i as { respuestas: unknown[] }).respuestas) : [];
  const v = [...new Set(lista.map((x) => [...String(x ?? '').replace(/\s+/g, ' ').trim()].slice(0, 400).join('')).filter(Boolean))].slice(0, MAX);
  await ej(`INSERT INTO sistema.configuracion (clave, valor, tipo, categoria, actualizado_en, actualizado_por)
      VALUES ('${CLAVE}', :v, 'text', 'asistente', now(), :u) ON CONFLICT (clave) DO UPDATE SET valor = excluded.valor, actualizado_en = now(), actualizado_por = :u`, { v: v.join('\n'), u: q.uid });
  recargarConfig();
  await registrarLog(q.uid, 'chat_respuestas', 'conversaciones', `Respuestas rápidas: ${v.length}`, p);
  return { mensaje: v.length ? 'Respuestas rápidas guardadas.' : 'Se volvió a las respuestas de siempre.', respuestas: v.length ? v : PREDETERMINADAS };
}
