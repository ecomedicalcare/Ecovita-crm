import { temaAviso, CANALES_LISTOS, NOMBRE_CANAL_AVISO, type CanalAviso, type FrecuenciaAviso } from '@ecovita/shared';
import { ej, sel, uno, type Cliente } from '@/lib/pg';
import { cfgBool } from '../acceso/config';
import { accesoDe, temasDe } from './comun';
import { entregar, type Item } from './entregar';

/**
 * Bandeja de salida de los avisos (plan §4.2). `encolar` se llama DENTRO de la transacción del cobro, la nota de crédito
 * o la marca: si se deshace, no hay aviso falso; el evento_id único evita avisar dos veces lo mismo. `despachar` reparte
 * cada evento a quien está suscrito y todavía tiene el permiso: «al momento» sale ya; «cada hora» y «cierre» quedan
 * pendientes para su resumen. La tarea programada reintenta lo que falló (máx. 3 veces). Nunca lanza hacia quien cobra.
 */
export interface EventoAviso { eventoId: string; tema: string; titulo: string; cuerpo: string; url?: string; irregular?: boolean; datos?: Record<string, unknown> }

/** Si en un despacho le tocan más de TOPE avisos iguales a alguien, se juntan en uno (contra el cansancio, plan §4.5). */
export const TOPE_IGUALES = 10;

export async function encolar(e: EventoAviso, c?: Cliente): Promise<void> {
  if (!temaAviso(e.tema)) throw new Error(`[avisos] tema desconocido: ${e.tema}`);
  await ej(`INSERT INTO sistema.avisos_cola (evento_id, tema, irregular, titulo, cuerpo, url, datos) VALUES (:id, :t, :i, :ti, :cu, :u, :d::jsonb)
    ON CONFLICT (evento_id) DO NOTHING`, { id: e.eventoId.slice(0, 200), t: e.tema, i: !!e.irregular, ti: e.titulo.slice(0, 200), cu: e.cuerpo.slice(0, 1000), u: e.url ?? null, d: JSON.stringify(e.datos ?? {}) }, c);
}

type Destinatario = { usuario_id: number; canal: CanalAviso; frecuencia: FrecuenciaAviso; email: string | null; telefono: string | null; nombre: string };
type Pendiente = { id: number; tema: string; irregular: boolean; titulo: string; cuerpo: string; url: string | null };

async function destinatarios(tema: string): Promise<Destinatario[]> {
  const filas = await sel<Destinatario>(`SELECT s.usuario_id::int AS usuario_id, s.canal, s.frecuencia, u.email, u.telefono, coalesce(nullif(u.nombre, ''), u.usuario) AS nombre
    FROM sistema.avisos_suscripciones s JOIN seguridad.usuarios u ON u.id = s.usuario_id AND u.activo AND u.deleted_at IS NULL
    WHERE s.tema = :t AND s.activo`, { t: tema });
  const vivos: Destinatario[] = [];
  for (const f of filas) {
    const a = await accesoDe(f.usuario_id);
    if (a && temasDe(a.rol, a.permisos).includes(tema)) vivos.push(f);
  }
  return vivos;
}

const anotar = (colaId: number, d: Destinatario, tema: string, estado: 'enviado' | 'fallido' | 'pendiente', error?: string) =>
  ej(`INSERT INTO sistema.avisos_envios (cola_id, usuario_id, tema, canal, frecuencia, estado, error) VALUES (:c, :u, :t, :k, :f, :e, :err)
    ON CONFLICT (cola_id, usuario_id, canal) DO UPDATE SET estado = excluded.estado, error = excluded.error, enviado_en = now()`,
  { c: colaId, u: d.usuario_id, t: tema, k: d.canal, f: d.frecuencia, e: estado, err: error?.slice(0, 500) ?? null });

/** Reparte lo pendiente de la bandeja. Devuelve cuántos eventos y envíos movió. */
export async function despachar(limite = 50): Promise<{ eventos: number; enviados: number; fallidos: number }> {
  const r = { eventos: 0, enviados: 0, fallidos: 0 };
  if (!(await cfgBool('ecognia_envios_automaticos', false))) return r;
  // Cada corrida toma sus filas (SKIP LOCKED): si el cron y el despacho tras un cobro coinciden, nada sale dos veces
  const cola = await sel<Pendiente>(`UPDATE sistema.avisos_cola SET despachado_en = now() WHERE id IN (SELECT id FROM sistema.avisos_cola
    WHERE despachado_en IS NULL AND intentos < 3 ORDER BY creado_en LIMIT :n FOR UPDATE SKIP LOCKED)
    RETURNING id::int AS id, tema, irregular, titulo, cuerpo, url`, { n: limite });
  // Agrupa por persona: «al momento» (o irregular) sale ahora; lo demás espera su resumen
  const ahora = new Map<string, { d: Destinatario; items: Pendiente[] }>();
  for (const e of cola) {
    let falla = '';
    try {
      for (const d of await destinatarios(e.tema)) {
        if (!CANALES_LISTOS.includes(d.canal)) continue;
        if (d.canal === 'whatsapp' && !e.irregular) continue; // por WhatsApp solo lo urgente (y el cierre, en cierre-enviar.ts)
        if (d.frecuencia !== 'momento' && !e.irregular) { await anotar(e.id, d, e.tema, 'pendiente'); continue; }
        const k = `${d.usuario_id}:${d.canal}:${e.tema}`;
        const g = ahora.get(k) ?? { d, items: [] };
        g.items.push(e);
        ahora.set(k, g);
      }
    } catch (x) { falla = (x as Error).message; }
    await ej(`UPDATE sistema.avisos_cola SET intentos = intentos + 1, error = :err, despachado_en = CASE WHEN :ok THEN now() END WHERE id = :id`, { id: e.id, ok: !falla, err: falla || null });
    r.eventos++;
  }
  const enviar = async (d: Destinatario, asunto: string, grupo: Item[], marcar: Pendiente[]) => {
    const s = await entregar(d.canal, { id: d.usuario_id, email: d.email, telefono: d.telefono, nombre: d.nombre }, asunto, grupo);
    for (const it of marcar) await anotar(it.id, d, it.tema, s.ok ? 'enviado' : 'fallido', s.error);
    if (s.ok) r.enviados++; else r.fallidos++;
  };
  for (const { d, items } of ahora.values()) {
    if (items.length <= TOPE_IGUALES) { for (const x of items) await enviar(d, x.titulo, [x], [x]); continue; }
    const tema = temaAviso(items[0]!.tema)!;
    const junto = { titulo: `${items.length} avisos de ${tema.titulo.toLowerCase()}`, cuerpo: `${items.slice(0, 5).map((x) => x.titulo).join(' · ')} …`, url: items[0]!.url };
    await enviar(d, junto.titulo, [junto], items);
  }
  return r;
}

/**
 * Resumen «cada hora»: los avisos pendientes de horas ya terminadas, un correo por persona y canal. Así, si la tarea
 * corre cada 30 min, nadie recibe dos resúmenes de la misma hora.
 */
export async function enviarResumenHora(): Promise<{ personas: number; avisos: number }> {
  if (!(await cfgBool('ecognia_envios_automaticos', false))) return { personas: 0, avisos: 0 };
  const todas = await sel<{ envio: number; usuario_id: number; canal: CanalAviso; email: string | null; telefono: string | null; nombre: string; tema: string; titulo: string; cuerpo: string; url: string | null; vivo: boolean }>(`SELECT e.id::int AS envio,
      e.usuario_id::int AS usuario_id, e.canal, u.email, u.telefono, coalesce(nullif(u.nombre, ''), u.usuario) AS nombre, e.tema, c.titulo, c.cuerpo, c.url, (u.activo AND u.deleted_at IS NULL) AS vivo
    FROM sistema.avisos_envios e JOIN sistema.avisos_cola c ON c.id = e.cola_id JOIN seguridad.usuarios u ON u.id = e.usuario_id
    WHERE e.estado = 'pendiente' AND e.frecuencia = 'hora' AND c.creado_en < date_trunc('hour', now()) ORDER BY c.creado_en LIMIT 2000`);
  // Auditoría de seguridad: los permisos se miran otra vez al enviar; a quien ya no le toca el tema, se le descarta
  const temas = new Map<number, string[]>();
  for (const f of todas) if (!temas.has(f.usuario_id)) { const a = await accesoDe(f.usuario_id); temas.set(f.usuario_id, a ? temasDe(a.rol, a.permisos) : []); }
  const filas = todas.filter((f) => f.vivo && temas.get(f.usuario_id)!.includes(f.tema));
  const fuera = todas.filter((f) => !filas.includes(f)).map((f) => f.envio);
  if (fuera.length) await ej(`UPDATE sistema.avisos_envios SET estado = 'fallido', error = 'Ya no tiene permiso para este tema', enviado_en = now() WHERE id = ANY(:ids::bigint[])`, { ids: fuera });
  const grupos = new Map<string, typeof filas>();
  for (const f of filas) grupos.set(`${f.usuario_id}:${f.canal}`, [...(grupos.get(`${f.usuario_id}:${f.canal}`) ?? []), f]);
  for (const g of grupos.values()) {
    const p = g[0]!;
    if (!CANALES_LISTOS.includes(p.canal)) continue;
    const s = await entregar(p.canal, { id: p.usuario_id, email: p.email, telefono: p.telefono, nombre: p.nombre }, `Resumen de la última hora · ${g.length} aviso${g.length === 1 ? '' : 's'}`, g);
    await ej(`UPDATE sistema.avisos_envios SET estado = :e, error = :err, enviado_en = now() WHERE id = ANY(:ids::bigint[])`, { e: s.ok ? 'enviado' : 'fallido', err: s.error ?? null, ids: g.map((x) => x.envio) });
  }
  return { personas: grupos.size, avisos: filas.length };
}

/** «Enviar una prueba» de Perfil › Avisos: por cada canal listo, directo a la persona, sin la bandeja ni el interruptor del corte. */
export async function enviarPrueba(uid: number) {
  const u = await uno<{ email: string | null; telefono: string | null; nombre: string }>('SELECT email, telefono, coalesce(nullif(nombre, \'\'), usuario) AS nombre FROM seguridad.usuarios WHERE id = :uid', { uid });
  if (!u) return { ok: false, error: 'No se encontró tu usuario.' };
  const item = [{ titulo: 'Prueba de avisos', cuerpo: 'Así te llegarán los avisos que elegiste en Perfil › Avisos.', url: '/perfil?tab=avisos' }];
  const por: string[] = [], mal: string[] = [];
  for (const canal of CANALES_LISTOS) {
    const r = await entregar(canal, { id: uid, email: u.email, telefono: u.telefono, nombre: u.nombre }, 'Prueba de avisos de Ecognia', item);
    if (r.ok) por.push(NOMBRE_CANAL_AVISO[canal].toLowerCase()); else mal.push(`${NOMBRE_CANAL_AVISO[canal]}: ${r.error ?? 'no salió'}`);
  }
  return por.length ? { ok: true, por, mal } : { ok: false, error: mal.join(' · ') || 'No hay canales listos.' };
}
