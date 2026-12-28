import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, readdir, rename, stat, unlink, utimes, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { ECO_VOZ, conNombre, dichoRecorrido, esSuperAdmin, fraseDePrueba, fraseDicha, paraDecir, pedirVozSchema, probarVozSchema, verVocesSchema, type VozEleven } from '@ecovita/shared';
import { carpetaArchivos } from '@/lib/archivos';
import { env } from '@/lib/env';
import { HttpError } from '@/lib/http';
import type { Quien } from '../agenda/comun';
import { ajustesRecorridos } from './recorridos-ajustes';
import { ajustesVoz, claveEleven, elevenLista } from './voz-ajustes';
import { firmaValida } from './voz-firma';
import { anotarGuardado, apartarLetras, cerrarLetras, fallarLetras } from './voz-uso';

/**
 * eco-9 (Carlos, 26-dic-2026) · Eco lee con ElevenLabs. Solo textos de Ecognia (un paso de un recorrido o lo que la API firmó) y
 * con tope de letras al mes. El audio se guarda en la carpeta privada y sirve para todos: la misma frase se paga una vez.
 * Cualquier falla vuelve como error y la pantalla sigue con la voz gratuita.
 */
const DIAS = 60;
const carpeta = () => path.join(carpetaArchivos(), 'eco-voz');

/** Error de ElevenLabs en palabras de la pantalla. Lo que respondió no se enseña ni se guarda: puede traer datos de la cuenta. */
function traducir(estado: number): HttpError {
  if (estado === 401) return new HttpError(502, 'ElevenLabs no aceptó la clave. Revísala, o revisa sus permisos.', 'voz_clave');
  if (estado === 402) return new HttpError(502, 'A la cuenta de ElevenLabs no le queda saldo, o su plan no incluye esta voz.', 'voz_saldo');
  if (estado === 404) return new HttpError(502, 'Esa voz ya no está en la cuenta de ElevenLabs. Elige otra.', 'voz_falta');
  if (estado === 429) return new HttpError(503, 'ElevenLabs está ocupado. Intenta en un momento.', 'voz_ocupada');
  return new HttpError(502, `ElevenLabs respondió con un error (${estado}).`, 'voz_error');
}
async function llamar(ruta: string, clave: string, cuerpo?: unknown): Promise<Response> {
  const r = await fetch(`${env().ELEVENLABS_BASE_URL}${ruta}`, { method: cuerpo ? 'POST' : 'GET', signal: AbortSignal.timeout(20_000),
    headers: { 'xi-api-key': clave, ...(cuerpo ? { 'Content-Type': 'application/json' } : {}) }, ...(cuerpo ? { body: JSON.stringify(cuerpo) } : {}) }).catch(() => null);
  if (!r) throw new HttpError(502, 'No hubo conexión con ElevenLabs.', 'voz_conexion');
  if (!r.ok) throw traducir(r.status);
  return r;
}

let limpiado = 0;
/** Una vez al día se borra el audio que nadie pidió en 60 días. */
async function limpiar() {
  if (Date.now() - limpiado < 86_400_000) return;
  limpiado = Date.now();
  for (const f of await readdir(carpeta()).catch(() => [] as string[])) {
    const ruta = path.join(carpeta(), f), s = await stat(ruta).catch(() => null);
    if (s && Date.now() - s.mtimeMs > DIAS * 86_400_000) await unlink(ruta).catch(() => undefined);
  }
}

const esMp3 = (b: Buffer) => b.length > 200 && (b.subarray(0, 3).toString('latin1') === 'ID3' || (b[0] === 0xff && (b[1]! & 0xe0) === 0xe0));
/** Dos personas que piden la misma frase a la vez esperan el mismo audio. */
const enCurso = new Map<string, Promise<Buffer>>();

async function audio(q: Quien, x: { clave: string; voz: string; modelo: string; texto: string; tope: number }): Promise<Buffer> {
  const huella = createHash('sha256').update(`${x.voz}|${x.modelo}|${x.texto}`).digest('hex'), ruta = path.join(carpeta(), `${huella}.mp3`);
  const hecho = await readFile(ruta).catch(() => null);
  if (hecho) {
    const ahora = new Date();
    void utimes(ruta, ahora, ahora).catch(() => undefined);
    void anotarGuardado(q, x.voz, x.modelo);
    return hecho;
  }
  const otro = enCurso.get(huella);
  if (otro) return otro;
  const nuevo = (async () => {
    const id = await apartarLetras(q, { voz: x.voz, modelo: x.modelo, letras: x.texto.length }, x.tope);
    try {
      // Multilingual v2 reconoce el idioma solo y no acepta que se lo digan
      const r = await llamar(`/v1/text-to-speech/${x.voz}?output_format=mp3_44100_64`, x.clave, { text: x.texto, model_id: x.modelo, ...(x.modelo === 'eleven_multilingual_v2' ? {} : { language_code: 'es' }) });
      const b = Buffer.from(await r.arrayBuffer());
      if (!esMp3(b)) throw new HttpError(502, 'ElevenLabs no devolvió un audio.', 'voz_vacia');
      await cerrarLetras(id);
      // Primero aparte y luego en su sitio: nadie lee un audio a medias
      const aparte = `${ruta}.${randomUUID()}`;
      await mkdir(carpeta(), { recursive: true }).then(() => writeFile(aparte, b)).then(() => rename(aparte, ruta)).catch((e: Error) => console.error('[eco] no se guardó el audio', e.message));
      void limpiar();
      return b;
    } catch (e) {
      await fallarLetras(id, e instanceof HttpError && (e.codigo === 'voz_conexion' || e.codigo === 'voz_vacia'));
      throw e;
    }
  })().finally(() => enCurso.delete(huella));
  enCurso.set(huella, nuevo);
  return nuevo;
}

export async function leerEnVoz(q: Quien, cuerpo: unknown): Promise<Buffer> {
  const i = pedirVozSchema.parse(cuerpo), e = await elevenLista();
  if (!e) throw new HttpError(409, 'La voz de ElevenLabs está apagada.', 'voz_apagada');
  let crudo: string | null;
  if ('recorrido' in i) { const d = dichoRecorrido(i.recorrido, i.paso, (await ajustesRecorridos()).textos[i.recorrido]); crudo = d && conNombre(d, e.a.nombre); }
  else if ('frase' in i) crudo = fraseDicha(i.frase);
  else crudo = firmaValida(i.texto, i.firma, e.a.montos) ? i.texto : null;
  if (!crudo) throw new HttpError(403, 'Ese texto no se puede leer con ElevenLabs.', 'voz_texto');
  const texto = paraDecir(crudo, e.a.pronunciacion);
  if (texto.length > ECO_VOZ.texto) throw new HttpError(413, 'El texto es muy largo para leerlo.', 'voz_larga');
  return audio(q, { clave: e.clave, voz: e.voz, modelo: e.a.modelo, texto, tope: e.a.tope });
}

const soloSuper = (q: Quien) => { if (!esSuperAdmin(q.claims.rol)) throw new HttpError(403, 'Solo el superadministrador puede cambiar la voz.', 'sin_permiso'); };
async function claveO(pegada: string): Promise<string> {
  const c = pegada || (await claveEleven());
  if (!c) throw new HttpError(422, 'Falta la clave de ElevenLabs. Pégala primero.', 'clave');
  return c;
}

interface VozDeEllos { voice_id?: string; name?: string; labels?: Record<string, string> | null }
/** ElevenLabs describe sus voces en inglés. Lo que no está aquí no se enseña. */
const EN_ESPANOL: Record<string, string> = {
  latin: 'latina', 'latin american': 'latina', mexican: 'mexicana', colombian: 'colombiana', argentine: 'argentina', chilean: 'chilena', peruvian: 'peruana', venezuelan: 'venezolana', dominican: 'dominicana',
  'puerto rican': 'puertorriqueña', cuban: 'cubana', peninsular: 'de España', castilian: 'de España', spanish: 'española', american: 'estadounidense', british: 'británica', australian: 'australiana', irish: 'irlandesa',
  calm: 'serena', soothing: 'relajante', soft: 'suave', gentle: 'amable', warm: 'cálida', deep: 'grave', confident: 'segura', professional: 'profesional', casual: 'informal', upbeat: 'animada', energetic: 'enérgica',
  mature: 'madura', formal: 'formal', classy: 'elegante', serious: 'seria', crisp: 'clara', pleasant: 'agradable', relaxed: 'relajada', wise: 'sabia', cheerful: 'alegre', natural: 'natural', friendly: 'cercana',
};
export async function vocesEleven(q: Quien, cuerpo: unknown): Promise<VozEleven[]> {
  soloSuper(q);
  const { clave } = verVocesSchema.parse(cuerpo);
  const c = await claveO(clave), todas: VozDeEllos[] = [];
  // De 100 en 100, hasta 500: más no caben en una lista que se pueda usar
  for (let i = 0, sigue = ''; i < 5; i++) {
    const r = await llamar(`/v2/voices?page_size=100&sort=name&sort_direction=asc${sigue && `&next_page_token=${encodeURIComponent(sigue)}`}`, c);
    const j = (await r.json().catch(() => ({}))) as { voices?: VozDeEllos[]; has_more?: boolean; next_page_token?: string | null };
    todas.push(...(j.voices ?? []));
    sigue = (j.has_more && j.next_page_token) || '';
    if (!sigue) break;
  }
  return todas.flatMap((v) => {
    if (!v.voice_id || !v.name) return [];
    const g = v.labels?.gender, detalle = [v.labels?.accent, v.labels?.description ?? v.labels?.descriptive].flatMap((x) => EN_ESPANOL[x?.toLowerCase().trim() ?? ''] ?? []).join(', ');
    return [{ id: v.voice_id, nombre: v.name.slice(0, 80), genero: g === 'female' ? 'f' as const : g === 'male' ? 'm' as const : null, detalle }];
  });
}

/** «Probar voz»: dice una frase fija con la voz elegida, aunque no se haya guardado. Cuenta en el tope como todo lo demás. */
export async function probarVoz(q: Quien, cuerpo: unknown): Promise<Buffer> {
  soloSuper(q);
  const i = probarVozSchema.parse(cuerpo), clave = await claveO(i.clave), a = await ajustesVoz();
  return audio(q, { clave, voz: i.voz, modelo: i.modelo, texto: fraseDePrueba(i.nombre), tope: a.tope });
}
export const responderAudio = (b: Buffer) => new Response(new Uint8Array(b), { headers: { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' } });
