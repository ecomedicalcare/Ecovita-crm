import { createHash } from 'node:crypto';
import { ECO_OIDO, VOZ_DE_FABRICA, ajustesVozSchema, esSuperAdmin, esferaDe, guardarVozSchema, type AjustesVozEco, type IdentidadEco, type PanelAspecto, type PanelVozEco } from '@ecovita/shared';
import { cifrar, descifrar } from '@/lib/cifrado';
import { HttpError } from '@/lib/http';
import { ej, tx, uno } from '@/lib/pg';
import { cfgTexto, recargarConfig } from '../acceso/config';
import type { Peticion } from '../acceso/registro';
import type { Quien } from '../agenda/comun';
import { registrarLog } from '../perfil/registro';
import { ajustesAspecto, personalDe } from './aspecto-ajustes';
import { ajustesGlobo } from './globo-ajustes';
import { ultimaFalla, usadoMs } from './oido-uso';
import { INICIO_MES } from '../ia/uso';

/** eco-9 · El nombre, la personalidad y la voz de Eco. La clave de ElevenLabs se guarda cifrada y nunca sale de la API. */
const AJUSTES = 'eco_voz', CLAVE = 'eco_voz_clave';

export async function ajustesVoz(): Promise<AjustesVozEco> {
  let guardado: unknown = null;
  try { guardado = JSON.parse(await cfgTexto(AJUSTES, 'null')); } catch { /* ajustes dañados: los de fábrica */ }
  const r = ajustesVozSchema.safeParse({ ...VOZ_DE_FABRICA, ...(guardado as object | null) });
  return r.success ? r.data : VOZ_DE_FABRICA;
}

/** Vacía si no hay o si ya no se puede descifrar (cambió la clave de cifrado del servidor). */
export async function claveEleven(): Promise<string> {
  const v = await cfgTexto(CLAVE, '');
  if (!v) return '';
  try { return descifrar(Buffer.from(v, 'base64')).toString('utf8'); } catch { return ''; }
}

/** eco-12 · Lo que ve quien configura la esfera. */
export const leerAspecto = async (): Promise<PanelAspecto> => ({ ajustes: await ajustesAspecto(), personaje: (await ajustesVoz()).personaje });
export const nombreEco = async () => (await ajustesVoz()).nombre;

/** La voz de ElevenLabs lista para usarse, o null: apagada, sin clave o sin voz elegida para esta personalidad. */
export async function elevenLista(): Promise<{ a: AjustesVozEco; clave: string; voz: string } | null> {
  const a = await ajustesVoz(), voz = a.eleven[a.personaje]?.id;
  if (a.motor !== 'elevenlabs' || !voz) return null;
  const clave = await claveEleven();
  return clave ? { a, clave, voz } : null;
}

/** ¿Lo que se dice lo entiende ElevenLabs? Encendido, con clave y con minutos para la frase más larga. */
const oidoEnNube = async (a: AjustesVozEco) => a.oido && a.oido_motor === 'elevenlabs' && !!(await claveEleven()) && (await usadoMs()) + ECO_OIDO.segundos * 1000 <= a.oido_tope * 60_000;

/** Con `uid`, lo que esa persona cambió para sí misma manda sobre lo de la clínica. */
export async function identidad(uid?: number): Promise<IdentidadEco> {
  const [a, { esfera, personal }, { sitio }, mio] = await Promise.all([ajustesVoz(), ajustesAspecto(), ajustesGlobo(), uid ? personalDe(uid) : null]);
  const serie = createHash('sha256').update(JSON.stringify([a.eleven[a.personaje]?.id, a.modelo, a.nombre, a.pronunciacion])).digest('base64url').slice(0, 12);
  return { serie, nombre: a.nombre, motor: a.motor === 'elevenlabs' && !(await elevenLista()) ? 'gratis' : a.motor, gratis: a.gratis, velocidad: a.velocidad, pronunciacion: a.pronunciacion, sitio: { ...sitio, ...mio?.sitio }, esfera: esferaDe(esfera, a.personaje), callada: !!mio?.sin_voz, personal, oido: a.oido, oido_nube: await oidoEnNube(a) };
}

export async function leerVoz(): Promise<PanelVozEco> {
  const [ajustes, clave, ms, falla, u] = await Promise.all([ajustesVoz(), claveEleven(), usadoMs(), ultimaFalla(), uno<{ letras: string; repetidas: string }>(`SELECT coalesce(sum(letras) FILTER (WHERE estado <> 'fallo'), 0) AS letras,
    count(*) FILTER (WHERE estado = 'guardado') AS repetidas FROM sistema.eco_voz_uso WHERE creado_en >= ${INICIO_MES}`)]);
  return { ajustes, con_clave: !!clave, uso: { letras: Number(u?.letras ?? 0), repetidas: Number(u?.repetidas ?? 0) }, oido: { minutos: Math.ceil(ms / 60_000), falla } };
}

export async function guardarVoz(q: Quien, cuerpo: unknown, p: Peticion) {
  if (!esSuperAdmin(q.claims.rol)) throw new HttpError(403, 'Solo el superadministrador puede cambiar la voz.', 'sin_permiso');
  const { clave, quitar_clave, ...a } = guardarVozSchema.parse(cuerpo), antes = await ajustesVoz(), habia = !!(await claveEleven());
  const tendra = clave ? true : habia && !quitar_clave;
  if (a.motor === 'elevenlabs' && !tendra) throw new HttpError(422, 'Falta la clave de ElevenLabs. Pégala o elige otra voz.', 'clave');
  if (a.motor === 'elevenlabs' && !a.eleven[a.personaje]) throw new HttpError(422, 'Elige la voz de ElevenLabs para esta personalidad.', 'eleven');
  const guardar = (c: Parameters<typeof ej>[2], k: string, x: string) => ej(`INSERT INTO sistema.configuracion (clave, valor, tipo, categoria, actualizado_en) VALUES (:k, :x, 'string', 'eco', now())
    ON CONFLICT (clave) DO UPDATE SET valor = excluded.valor, actualizado_en = now()`, { k, x }, c);
  await tx(async (t) => {
    await guardar(t, AJUSTES, JSON.stringify(a));
    if (clave) await guardar(t, CLAVE, cifrar(Buffer.from(clave, 'utf8')).toString('base64'));
    else if (quitar_clave) await guardar(t, CLAVE, '');
  });
  recargarConfig();
  const cambioClave = clave ? 'nueva' : quitar_clave && habia ? 'borrada' : 'igual';
  await registrarLog(q.uid, 'editar', 'configuracion', `Eco: nombre y voz (${a.nombre}, ${a.motor})`, p, { antes: { ...antes }, nuevos: { ...a, clave: cambioClave } });
  return { ok: true, mensaje: a.nombre === antes.nombre ? 'Guardado.' : `Guardado. Desde ahora se llama ${a.nombre}.` };
}
