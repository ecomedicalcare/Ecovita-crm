import type { CanalChat, ContextoRecepcion } from '@ecovita/shared';
import { ej, num, tx, uno } from '@/lib/pg';
import { enviarA, type Cuenta, type Envio } from './meta';
import { textoGuardado, type Saliente } from './formato';
import type { EstadoCita } from './pasos';
import { anunciar } from './vivo';
import type { Aviso, Eco, Entrante } from './webhook';

/** eco-8b · Lo que se guarda de cada conversación. */
export interface Conversacion {
  id: number; canal: CanalChat; contacto: string; nombre: string; estado: 'auto' | 'persona'; pendiente: boolean; avisada: boolean;
  contexto: Partial<ContextoRecepcion> & { menu?: string[]; cita?: EstadoCita }; persona_en: Date | null; atiende_id: number | null;
}
export const CAMPOS = `id::int, canal, contacto, nombre, estado, pendiente, avisada, contexto, persona_en, atiende_id::int`;
const DIAS = 90;
/** Espera a alguien de la clínica (se cuenta desde la primera vez que hizo falta) y deja de esperar. */
export const ESPERA = 'pendiente = true, espera_desde = coalesce(espera_desde, now())';
export const SIN_ESPERA = 'pendiente = false, espera_desde = NULL, urgente = false';
/** Deja de esperar, salvo por lo que el paciente escribió después de lo último que se había visto (`visto`): eso sigue por contestar. */
export const soltar = (id: number, visto: number) => ej(`UPDATE sistema.conversaciones c SET pendiente = c.pendiente AND n.en IS NOT NULL, urgente = c.urgente AND n.en IS NOT NULL, espera_desde = CASE WHEN c.pendiente THEN n.en END
  FROM (SELECT min(creado_en) AS en FROM sistema.conversacion_mensajes WHERE conversacion_id = :id AND autor = 'paciente' AND id > :visto) n WHERE c.id = :id`, { id, visto });
export const cargar = (id: number) => uno<Conversacion>(`SELECT ${CAMPOS} FROM sistema.conversaciones WHERE id = :id`, { id });

/** Guarda el mensaje; null si ya estaba (Meta repite lo que cree que no llegó). */
export const guardarEntrante = (e: Entrante): Promise<{ id: number; nueva: boolean } | null> => tx(async (t) => {
  // Primero por el id de Meta: quien esconde su teléfono después sigue en su misma conversación
  let c = await uno<{ id: number }>(`SELECT id::int FROM sistema.conversaciones WHERE canal = :canal AND (contacto = :contacto OR (:meta::text IS NOT NULL AND meta_id = :meta)) ORDER BY (contacto = :contacto) DESC LIMIT 1`, { canal: e.canal, contacto: e.contacto, meta: e.meta }, t);
  const nueva = !c;
  c ??= await uno<{ id: number }>(`INSERT INTO sistema.conversaciones (canal, contacto, meta_id, nombre) VALUES (:canal, :contacto, :meta, :nombre)
    ON CONFLICT (canal, contacto) DO UPDATE SET meta_id = coalesce(excluded.meta_id, conversaciones.meta_id) RETURNING id::int`, { canal: e.canal, contacto: e.contacto, meta: e.meta, nombre: e.nombre }, t);
  const n = await ej(`INSERT INTO sistema.conversacion_mensajes (conversacion_id, autor, texto, externo_id, creado_en) VALUES (:id, 'paciente', :texto, :externo, :en) ON CONFLICT (externo_id) DO NOTHING`,
    { id: c!.id, texto: e.texto, externo: e.externo, en: e.en }, t);
  if (!n) return null;
  await ej(`UPDATE sistema.conversaciones SET nombre = coalesce(nullif(:nombre, ''), nombre), meta_id = coalesce(:meta, meta_id), ultimo_en = greatest(ultimo_en, :en), ultima_entrante_en = greatest(ultima_entrante_en, :en) WHERE id = :id`,
    { id: c!.id, nombre: e.nombre, meta: e.meta, en: e.en }, t);
  return { id: c!.id, nueva };
});

/** Manda y deja escrito qué pasó. Se anota antes de mandar: si el servidor se apaga a la mitad, se ve «enviando». */
export async function mandar(cuenta: Cuenta, c: Pick<Conversacion, 'id' | 'contacto' | 'canal'>, m: Saliente, autor: 'recepcionista' | 'persona', usuario: number | null = null, espera: number | null = null): Promise<Envio> {
  const f = await uno<{ id: number }>(`INSERT INTO sistema.conversacion_mensajes (conversacion_id, autor, usuario_id, texto, estado, espera_seg) VALUES (:c, :autor, :u, :texto, 'enviando', :espera) RETURNING id`,
    { c: c.id, autor, u: usuario, texto: textoGuardado(m, c.canal), espera });
  anunciar();
  const r = await enviarA(cuenta, c.contacto, m);
  await ej(`UPDATE sistema.conversacion_mensajes SET estado = CASE WHEN estado = 'enviando' THEN :estado ELSE estado END, externo_id = :externo, error = :error WHERE id = :id`,
    { id: f!.id, estado: r.ok ? 'enviado' : 'fallido', externo: r.ok ? r.id || null : null, error: r.ok ? null : r.error });
  await ej('UPDATE sistema.conversaciones SET ultimo_en = now() WHERE id = :id', { id: c.id });
  anunciar();
  return r;
}

const ORDEN = `array_position(ARRAY['enviando','enviado','entregado','leido'], :estado)`;
/** Entregado, leído o rebotado. Pueden llegar en desorden: nunca se vuelve atrás. */
export async function anotarAviso(a: Aviso): Promise<void> {
  let n: number;
  if (a.estado === 'fallido') {
    n = await ej(`WITH m AS (UPDATE sistema.conversacion_mensajes SET estado = 'fallido', error = :error WHERE externo_id = :x AND autor <> 'paciente' RETURNING conversacion_id)
      UPDATE sistema.conversaciones SET ${ESPERA} WHERE id IN (SELECT conversacion_id FROM m)`, { x: a.externo, error: a.error });
  } else {
    n = await ej(`UPDATE sistema.conversacion_mensajes SET estado = :estado WHERE externo_id = :x AND autor <> 'paciente' AND estado <> 'fallido'
      AND ${ORDEN} > coalesce(array_position(ARRAY['enviando','enviado','entregado','leido'], estado), 0)`, { x: a.externo, estado: a.estado });
  }
  // Lo que no cambió nada no despierta a las bandejas abiertas
  if (n) anunciar();
}

/** Alguien contestó desde Instagram o desde la página de Facebook: queda en la bandeja y la recepcionista se calla. Lo que mandó Ecognia se reconoce por el texto. */
/** La reserva que estaba abierta se cierra: un «sí» de después no confirma ni cancela nada. */
export const SIN_CITA = `contexto = contexto - 'cita' - 'menu'`;
export async function anotarEco(e: Eco): Promise<void> {
  const c = await uno<{ id: number }>(`SELECT id::int FROM sistema.conversaciones WHERE canal = :canal AND contacto = :c`, { canal: e.canal, c: e.contacto });
  if (!c) return;
  const propio = await num(`SELECT count(*) FROM sistema.conversacion_mensajes WHERE externo_id = :x OR (conversacion_id = :c AND autor <> 'paciente' AND creado_en > now() - interval '10 minutes' AND regexp_replace(texto, '\\s+', ' ', 'g') = regexp_replace(:t, '\\s+', ' ', 'g'))`, { x: e.externo, c: c.id, t: e.texto });
  if (Number(propio)) return;
  await ej(`INSERT INTO sistema.conversacion_mensajes (conversacion_id, autor, texto, externo_id, estado) VALUES (:c, 'persona', :t, :x, 'enviado') ON CONFLICT (externo_id) DO NOTHING`, { c: c.id, t: e.texto, x: e.externo });
  await ej(`UPDATE sistema.conversaciones SET estado = 'persona', persona_en = now(), ${SIN_CITA}, ${SIN_ESPERA}, ultimo_en = now() WHERE id = :id`, { id: c.id });
  anunciar();
}
/** La persona borró su mensaje: aquí también se borra lo que decía. */
export const borrarTexto = (externo: string) => ej(`UPDATE sistema.conversacion_mensajes SET texto = '[Mensaje eliminado]' WHERE externo_id = :x`, { x: externo });

export async function purgarConversaciones(): Promise<void> {
  await ej(`DELETE FROM sistema.conversaciones WHERE ultimo_en < now() - interval '${DIAS} days'`);
  await ej(`DELETE FROM sistema.conversacion_mensajes WHERE creado_en < now() - interval '${DIAS} days'`);
  await ej(`DELETE FROM sistema.conversacion_notas WHERE creado_en < now() - interval '${DIAS} days'`);
}
