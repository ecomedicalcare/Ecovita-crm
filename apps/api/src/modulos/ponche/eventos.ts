import { jsonDe, leerEventoHttp, type FilaReloj } from '@ecovita/shared';
import { HttpError, json } from '@/lib/http';
import { permitir } from '@/lib/limites';
import { peticionDe } from '../acceso/peticion';
import { ingresarMarcas } from './reloj-ingresar';
import { llaveDe, relojConLlave } from './relojes';

/**
 * pon-3b · eventos HTTP (Hikvision «HTTP listening», Dahua «subir eventos», Suprema y otros con webhook). La llave va en
 * la cabecera o, para los relojes que no dejan poner cabeceras, al final de la dirección (/api/reloj/eventos/LLAVE).
 * El cuerpo puede ser JSON o un formulario multipart (Hikvision manda el JSON en una parte y la foto en otra: la foto no
 * se lee ni se guarda, R6). Lo que no es una marca responde 200 para que el reloj no reintente sin fin.
 */
const TOPE_BYTES = 5 * 1024 * 1024;
const TOPE_PARTE = 256 * 1024;
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store' } };

async function cuerpos(req: Request): Promise<unknown[]> {
  const tipo = (req.headers.get('content-type') ?? '').toLowerCase();
  if (tipo.includes('multipart/form-data')) {
    const f = await req.formData().catch(() => null);
    if (!f) return [];
    const partes: unknown[] = [], valores: FormDataEntryValue[] = [];
    f.forEach((v) => { valores.push(v); });
    for (const v of valores) {
      if (typeof v === 'string') partes.push(jsonDe(v));
      else if (v.size <= TOPE_PARTE && !v.type.startsWith('image/')) partes.push(jsonDe(await v.text()));
    }
    return partes.filter((x) => x !== null);
  }
  const uno = jsonDe(await req.text().catch(() => ''));
  return uno === null ? [] : [uno];
}

export async function recibirEventos(req: Request, llaveRuta?: string): Promise<Response> {
  const p = peticionDe(req);
  if (!(await permitir(`reloj-eventos:${p.ip}`, 600, 60))) throw new HttpError(429, 'Demasiadas llamadas: espera un minuto.', 'limite');
  if (Number(req.headers.get('content-length') ?? 0) > TOPE_BYTES) throw new HttpError(413, 'El evento es demasiado grande.', 'cuerpo');
  const reloj = await relojConLlave(llaveDe(req) || (llaveRuta ?? '').trim(), p, 'de eventos');
  const filas: FilaReloj[] = (await cuerpos(req)).flatMap(leerEventoHttp).slice(0, 1000);
  if (!filas.length) return json({ guardadas: 0, repetidas: 0, sin_dueno: 0, cerradas: 0, mensaje: 'Sin marcas en este evento.' }, SIN_CACHE);
  return json(await ingresarMarcas(reloj, filas, 'vivo'), SIN_CACHE);
}
