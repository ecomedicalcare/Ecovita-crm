import { CANALES_LISTOS, type CanalAviso } from '@ecovita/shared';
import { ej, sel, uno } from '@/lib/pg';
import { env } from '@/lib/env';
import { cfgBool, cfgTexto } from '../acceso/config';
import { correo } from '../agenda/avisos/canales';
import { nombreClinica } from '../agenda/avisos/plantillas';
import { accesoDe, temasDe } from './comun';
import { datosCierre, type Cierre } from './cierre';
import { htmlCierre, resumenCorto } from './cierre-html';
import { pdfCierre } from './cierre-pdf';
import { entregar } from './entregar';
import { enviarPush } from './push';

const adjunto = async (c: Cierre, clinica: string) => ({ filename: `cierre-${c.desde}${c.desde !== c.hasta ? `-a-${c.hasta}` : ''}.pdf`, content: await pdfCierre(c, clinica), contentType: 'application/pdf' });

/**
 * Envío del cierre automático del día (av-4) y del resumen semanal de los lunes. Sale a quien tenga el tema «Caja y
 * cierre del día», también en un día sin ventas (así el silencio no se confunde con una falla, plan §8). Una sola vez por
 * día: la marca `avisos_cierre_ultimo` se toma con un UPDATE atómico antes de enviar, para que dos corridas del cron no
 * dupliquen. Lo pendiente «en el cierre» de otros temas va al final del correo.
 */
const ZONA = 'America/Santo_Domingo';
/** Toma la marca del día (o de la semana) si todavía no se tomó. true = a esta corrida le toca enviar. */
async function tomarMarca(clave: string, valor: string) {
  return !!(await uno(`INSERT INTO sistema.configuracion (clave, valor, tipo, categoria, editable_ui) VALUES (:c, :v, 'string', 'avisos', false)
    ON CONFLICT (clave) DO UPDATE SET valor = excluded.valor, actualizado_en = now() WHERE sistema.configuracion.valor IS DISTINCT FROM excluded.valor RETURNING id`, { c: clave, v: valor }));
}

type Dest = { usuario_id: number; canal: CanalAviso; email: string | null; telefono: string | null; nombre: string };

export async function enviarCierre(desde: string, hasta: string) {
  const subs = await sel<Dest>(`SELECT DISTINCT s.usuario_id::int AS usuario_id, s.canal, u.email, u.telefono, coalesce(nullif(u.nombre, ''), u.usuario) AS nombre
    FROM sistema.avisos_suscripciones s JOIN seguridad.usuarios u ON u.id = s.usuario_id AND u.activo AND u.deleted_at IS NULL WHERE s.tema = 'caja' AND s.activo`);
  const clinica = await nombreClinica();
  const cache = new Map<boolean, Cierre>();
  let enviados = 0, fallidos = 0;
  for (const d of subs) {
    if (!CANALES_LISTOS.includes(d.canal)) continue;
    const a = await accesoDe(d.usuario_id);
    const temas = a ? temasDe(a.rol, a.permisos) : [];
    if (!temas.includes('caja')) continue;
    const conPonche = desde === hasta && temas.includes('asistencia');
    const c = cache.get(conPonche) ?? await datosCierre(desde, hasta, conPonche);
    cache.set(conPonche, c);
    const asunto = `${desde === hasta ? 'Cierre del día' : 'Resumen de la semana'} · ${resumenCorto(c)}`;
    const extra = desde === hasta ? (await pendientesCierre(d.usuario_id, d.canal)).filter((x) => temas.includes(x.tema)) : [];
    const titulo = desde === hasta ? 'Cierre del día' : 'Resumen de la semana';
    const r = d.canal === 'correo'
      ? d.email ? await correo(d.email, d.nombre, asunto, htmlCierre(c, clinica, extra.map((x) => x.it), env().APP_URL), asunto, [await adjunto(c, clinica)]) : { ok: false, error: 'Sin correo en su perfil' }
      : d.canal === 'whatsapp' ? await entregar('whatsapp', { id: d.usuario_id, email: d.email, telefono: d.telefono, nombre: d.nombre }, titulo, [{ titulo: resumenCorto(c), cuerpo: '', url: null }])
        : await enviarPush(d.usuario_id, { titulo, cuerpo: resumenCorto(c), url: '/en-vivo', etiqueta: 'cierre' });
    if (extra.length) await ej(`UPDATE sistema.avisos_envios SET estado = :e, error = :err, enviado_en = now() WHERE id = ANY(:ids::bigint[])`,
      { e: r.ok ? 'enviado' : 'fallido', err: r.error ?? null, ids: extra.map((x) => x.id) });
    if (r.ok) enviados++; else fallidos++;
  }
  return { personas: subs.length, enviados, fallidos };
}

async function pendientesCierre(uid: number, canal: CanalAviso) {
  const f = await sel<{ id: number; tema: string; titulo: string; cuerpo: string }>(`SELECT e.id::int AS id, e.tema, c.titulo, c.cuerpo FROM sistema.avisos_envios e JOIN sistema.avisos_cola c ON c.id = e.cola_id
    WHERE e.usuario_id = :u AND e.canal = :k AND e.estado = 'pendiente' AND e.frecuencia = 'cierre' ORDER BY c.creado_en LIMIT 200`, { u: uid, k: canal });
  return f.map((x) => ({ id: x.id, tema: x.tema, it: { titulo: x.titulo, cuerpo: x.cuerpo } }));
}

/** Lo llama el cron cada 30 min: el cierre a la hora configurada (20:00) y el resumen semanal el lunes a la misma hora. */
export async function cierreSiToca() {
  if (!(await cfgBool('ecognia_envios_automaticos', false))) return null;
  const ahora = await uno<{ hoy: string; hora: string; dow: number; lunes: string; domingo: string }>(`SELECT to_char(n, 'YYYY-MM-DD') AS hoy, to_char(n, 'HH24:MI') AS hora,
      extract(isodow FROM n)::int AS dow, to_char(n::date - 7, 'YYYY-MM-DD') AS lunes, to_char(n::date - 1, 'YYYY-MM-DD') AS domingo FROM (SELECT now() AT TIME ZONE '${ZONA}' AS n) x`);
  if (!ahora) return null;
  const hora = (await cfgTexto('avisos_cierre_hora', '20:00')).slice(0, 5) || '20:00';
  if (ahora.hora < hora) return null;
  const r: Record<string, unknown> = {};
  if (await tomarMarca('avisos_cierre_ultimo', ahora.hoy)) r.dia = await enviarCierre(ahora.hoy, ahora.hoy);
  if (ahora.dow === 1 && (await cfgBool('avisos_resumen_semanal', true)) && (await tomarMarca('avisos_semanal_ultimo', ahora.hoy)))
    r.semana = await enviarCierre(ahora.lunes, ahora.domingo);
  return r;
}

/** «Enviarme el cierre de hoy» (Configuración › Avisos al equipo): el cierre de hoy hasta ahora, solo a quien lo pide y por correo. */
export async function cierreDePrueba(uid: number) {
  const u = await uno<{ email: string | null; nombre: string }>(`SELECT email, coalesce(nullif(nombre, ''), usuario) AS nombre FROM seguridad.usuarios WHERE id = :uid`, { uid });
  if (!u?.email) return { ok: false, error: 'Tu usuario no tiene correo: agrégalo en Mi perfil.' };
  const a = await accesoDe(uid);
  const hoy = (await uno<{ d: string }>(`SELECT to_char(now() AT TIME ZONE '${ZONA}', 'YYYY-MM-DD') AS d`))!.d;
  const c = await datosCierre(hoy, hoy, !!a && temasDe(a.rol, a.permisos).includes('asistencia'));
  const asunto = `Cierre del día (prueba, hasta ahora) · ${resumenCorto(c)}`;
  const clinica = await nombreClinica();
  return correo(u.email, u.nombre, asunto, htmlCierre(c, clinica, [], env().APP_URL), asunto, [await adjunto(c, clinica)]);
}
