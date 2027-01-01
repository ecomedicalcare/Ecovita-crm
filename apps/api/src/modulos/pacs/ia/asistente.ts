import { SECCIONES_INFORME, camposDeIa, proveedorIa, type EstadoIaPacs, type MensajeIaPacs, type RespChatIaPacs, type SugerenciaIaPacs, type TextosInforme, type UsoIaPacs } from '@ecovita/shared';
import { permitir } from '@/lib/limites';
import { ej, sel, uno } from '@/lib/pg';
import type { Peticion } from '../../acceso/registro';
import { cfgBool, cfgNum } from '../../acceso/config';
import { configIa } from '../../evaluaciones/ia';
import { EDAD, err, exigir, id, log, puede, s, type Entrada, type Quien } from '../comun';
import { htmlSeguro } from '../informe/html';
import type { Identidad } from '../../ia/tapar-clinico';
import { preguntarPacs } from './llamar';
import { preguntar } from './proveedor';
import { PROMPT_CHAT, aHtml, ficha, pedidoSugerir, type Ficha } from './prompts';
import { citar, contextoIa } from './biblioteca';

/**
 * Asistente del informe: «Sugerir con IA» (borrador de las 4 secciones) y «Chat con IA» (conversación
 * guardada por estudio en pacs.ia_mensajes). Pide puede_informar_pacs, respeta el interruptor pacs_ia_activa y el tope
 * diario pacs_ia_limite_diario por usuario, contado en la bitácora (cerrar sesión no lo reinicia, como en el CRM).
 */
const ACC = ['pacs_ia', 'pacs_ia_chat', 'pacs_ia_revisar', 'pacs_ia_aprender'];
const MANANA = "date_trunc('day', now() AT TIME ZONE 'America/Santo_Domingo') AT TIME ZONE 'America/Santo_Domingo'";

export async function uso(uid: number): Promise<UsoIaPacs> {
  const limite = await cfgNum('pacs_ia_limite_diario', 20, 1, 1000);
  const r = await uno<{ n: number; reinicio: string }>(`SELECT count(*)::int AS n, to_char((${MANANA}) + interval '1 day', 'YYYY-MM-DD"T"HH24:MI:SSOF') AS reinicio
    FROM sistema.auditoria WHERE usuario_id = :u AND accion = ANY(:a) AND creado_en >= ${MANANA}`, { u: uid, a: ACC });
  const usadas = r?.n ?? 0;
  return { usadas, limite, restantes: Math.max(0, limite - usadas), reinicio: r?.reinicio ?? '' };
}

export async function estadoIa(q: Quien): Promise<EstadoIaPacs> {
  exigir(puede(q, 'puede_informar_pacs'), 'No tienes permiso para usar el asistente de IA.');
  const c = await configIa();
  return { activa: await cfgBool('pacs_ia_activa', true), configurada: !!c.clave, proveedor: c.proveedor, modelo: c.modelo, ...(await uso(q.uid)) };
}

/** Comprobaciones comunes antes de llamar al proveedor: permiso, interruptor, clave, tope y el estudio. */
export async function preparar(q: Quien, estudioId: unknown) {
  exigir(puede(q, 'puede_informar_pacs'), 'No tienes permiso para usar el asistente de IA.');
  if (!(await cfgBool('pacs_ia_activa', true))) throw err('El asistente de IA de PACS está apagado. Se enciende en «Retención, recordatorios e IA».', 403, 'ia_apagada');
  const c = await configIa();
  if (!c.clave) throw err(`Falta la clave de ${proveedorIa(c.proveedor).empresa} en Configuración › Inteligencia › IA y APIs.`, 409, 'ia_sin_clave');
  const u = await uso(q.uid);
  if (u.restantes <= 0) throw err(`Límite diario de consultas IA alcanzado (${u.limite}/día). Se reinicia mañana a las 00:00.`, 429, 'ia_tope');
  const f = await uno<Ficha & Identidad>(`SELECT pe.id, coalesce(pe.tipo_estudio, '') AS tipo, pe.modalidad, coalesce(pe.region_anatomica, '') AS region,
      coalesce(pe.indicacion_clinica, '') AS indicacion, coalesce(pe.lado, '') AS lado, coalesce(p.sexo, '') AS sexo, ${EDAD} AS edad,
      coalesce(p.nombre, '') AS nombre, coalesce(p.apellido, '') AS apellido, coalesce(p.cedula, '') AS cedula, coalesce(p.pasaporte, '') AS pasaporte
    FROM pacs.estudios pe JOIN clinico.pacientes p ON p.id = pe.paciente_id WHERE pe.id = :id AND pe.deleted_at IS NULL`, { id: id(estudioId) });
  if (!f) throw err('Estudio no encontrado.', 404, 'no_existe');
  // `quien` no se manda: sirve para reconocer al paciente en lo escrito y taparlo
  const { nombre, apellido, cedula, pasaporte, ...e } = f;
  return { c, e, quien: { nombre, apellido, cedula, pasaporte } };
}
export const borrador = (i: Entrada): Partial<TextosInforme> => {
  const b = (i.contexto ?? {}) as Record<string, unknown>;
  return Object.fromEntries(SECCIONES_INFORME.map((x) => [x.k, s(b[x.k]).slice(0, 20000)]));
};

export async function sugerir(q: Quien, i: Entrada, p: Peticion): Promise<SugerenciaIaPacs> {
  const { c, e, quien } = await preparar(q, i.estudio_id);
  const modo = i.modo === 'hallazgo' ? 'hallazgo' : 'redactar', pedido = s(i.pedido).trim().slice(0, 2000);
  if (modo === 'hallazgo' && !pedido) throw err('Describe el hallazgo (qué, dónde, medidas y lado).');
  const ctx = await contextoIa(q, e, borrador(i), pedido);
  const r = await preguntarPacs(q, c, quien, pedidoSugerir(e, borrador(i), modo, pedido, ctx.texto));
  let j: Record<string, unknown> | null = null;
  const limpio = r.texto.replace(/^```(json)?\s*/i, '').replace(/\s*```$/, '');
  try { j = JSON.parse(limpio) as Record<string, unknown>; } catch { const m = limpio.match(/\{[\s\S]+\}/); try { j = m ? (JSON.parse(m[0]) as Record<string, unknown>) : null; } catch { j = null; } }
  if (!j) throw err('La IA no devolvió un formato válido. Intenta de nuevo.', 502, 'ia_formato');
  // ia-inf-1: las medidas que la IA no inventó llegan como marcas y aquí pasan a campos de la hoja (id únicos por sección)
  const textos = Object.fromEntries(SECCIONES_INFORME.map((x) => [x.k, camposDeIa(htmlSeguro(aHtml(s(j[x.k]))), `ia-${x.k}-`)])) as TextosInforme;
  await log(q, 'pacs_ia', `AI Assist ${modo} [${r.c.proveedor} · ${r.c.modelo}] estudio #${e.id} — ${r.tokens} tokens`, p, e.id);
  const usadas = new Set((Array.isArray(j.fuentes) ? j.fuentes : []).map((x) => s(x).replace(/[^\dF]/gi, '').toUpperCase()));
  return { textos, uso: await uso(q.uid), proveedor: r.c.proveedor, fuentes: ctx.fuentes.filter((f) => usadas.has(f.ref)) };
}

export async function chat(q: Quien, i: Entrada, p: Peticion): Promise<RespChatIaPacs> {
  const msg = s(i.mensaje).trim();
  if (!msg) throw err('Escribe un mensaje.');
  if (msg.length > 4000) throw err('Mensaje demasiado largo (máximo 4000 caracteres).');
  const { c, e, quien } = await preparar(q, i.estudio_id);
  const hist = await sel<{ rol: string; contenido: string }>(`SELECT rol, contenido FROM pacs.ia_mensajes WHERE estudio_id = :id AND deleted_at IS NULL ORDER BY id`, { id: e.id });
  const turnos = [...hist.slice(-40).map((h) => ({ rol: h.rol === 'assistant' ? 'assistant' as const : 'user' as const, texto: h.contenido })), { rol: 'user' as const, texto: msg }];
  while (turnos.length && turnos[0]?.rol !== 'user') turnos.shift();
  const ctx = await contextoIa(q, e, borrador(i), msg);
  // Las instrucciones van solas y fijas (la caché del proveedor las cobra menos); el caso, con el último mensaje
  turnos.at(-1)!.texto = `${ctx.texto}Esta es la ficha del estudio sobre el que están conversando:\n${ficha(e, borrador(i))}\n\nEl médico dice:\n${msg}`;
  const r = await preguntarPacs(q, c, quien, { system: PROMPT_CHAT, turnos, web: true });
  const resp = citar(camposDeIa(htmlSeguro(aHtml(r.texto)), 'ia-chat-'), ctx.fuentes);
  await ej(`INSERT INTO pacs.ia_mensajes (estudio_id, rol, contenido, proveedor, tokens, creado_en) VALUES (:id, 'user', :m, :pv, :t, now()), (:id, 'assistant', :r, :pv, :t, now())`,
    { id: e.id, m: msg, r: resp, pv: r.c.proveedor, t: r.tokens });
  await log(q, 'pacs_ia_chat', `Chat IA [${r.c.proveedor} · ${r.c.modelo}] estudio #${e.id} — ${r.tokens} tokens`, p, e.id);
  return { respuesta: resp, uso: await uso(q.uid), proveedor: r.c.proveedor };
}

/** Historial y limpiar: no llaman al proveedor, no gastan cuota ni dependen del interruptor. */
export async function historial(q: Quien, estudioId: unknown): Promise<MensajeIaPacs[]> {
  exigir(puede(q, 'puede_informar_pacs'), 'No tienes permiso para usar el asistente de IA.');
  const f = await sel<{ rol: string; contenido: string; creado: string }>(`SELECT rol, contenido, to_char(creado_en, 'YYYY-MM-DD HH24:MI:SS') AS creado
    FROM pacs.ia_mensajes WHERE estudio_id = :id AND deleted_at IS NULL ORDER BY id`, { id: id(estudioId) });
  return f.map((m) => ({ rol: m.rol === 'assistant' ? 'assistant' : 'user', contenido: m.rol === 'assistant' ? htmlSeguro(m.contenido) : m.contenido, creado: m.creado }));
}
export async function limpiar(q: Quien, i: Entrada, p: Peticion) {
  exigir(puede(q, 'puede_informar_pacs'), 'No tienes permiso para usar el asistente de IA.');
  const n = await ej(`UPDATE pacs.ia_mensajes SET deleted_at = now(), deleted_by = :u, motivo_borrado = 'Conversación reiniciada' WHERE estudio_id = :id AND deleted_at IS NULL`, { id: id(i.estudio_id), u: q.uid });
  await log(q, 'pacs_ia_limpiar', `Conversación de IA reiniciada (estudio #${id(i.estudio_id)})`, p, id(i.estudio_id));
  return { ok: true, borrados: n, msg: 'Conversación reiniciada.' };
}

/** «Verificar conexión» (verificar_ia del CRM): una consulta mínima al proveedor; no cuenta para el tope. */
export async function verificar(q: Quien) {
  exigir(puede(q, 'puede_cfg_pacs') || puede(q, 'puede_informar_pacs'), 'No tienes permiso.');
  const c = await configIa();
  if (!c.clave) return { ok: false, proveedor: c.proveedor, modelo: c.modelo, msg: `Falta la clave de ${proveedorIa(c.proveedor).empresa} en Configuración › Inteligencia › IA y APIs.` };
  if (!(await permitir(`ia_verificar:${q.uid}`, 10, 3600))) return { ok: false, proveedor: c.proveedor, modelo: c.modelo, msg: 'Ya probaste 10 veces en una hora. Espera un rato.' };
  const t0 = Date.now();
  try {
    await preguntar(c, { system: 'Responde solo con la palabra OK.', turnos: [{ rol: 'user', texto: 'Prueba de conexión.' }], maxTokens: 2000 });
    return { ok: true, proveedor: c.proveedor, modelo: c.modelo, msg: `Conexión correcta con ${proveedorIa(c.proveedor).t} (${c.modelo}) en ${((Date.now() - t0) / 1000).toFixed(1)} s.` };
  } catch (e) { return { ok: false, proveedor: c.proveedor, modelo: c.modelo, msg: e instanceof Error ? e.message : String(e) }; }
}
