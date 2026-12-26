import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { conNombre, type RespuestaEco } from '@ecovita/shared';
import { env } from '@/lib/env';
import { temaPorId } from './guia';
import { elevenLista, nombreEco } from './voz-ajustes';

/**
 * eco-9 · Qué puede leer ElevenLabs. La API firma cada texto que ella misma escribió y que puede salir de Ecognia; sin firma no
 * se lee fuera. Así nadie manda un texto suyo (ni el nombre de un paciente) a un servicio externo desde la pantalla.
 */
const llave = () => createHash('sha256').update(`eco-voz:${env().JWT_ACCESS_SECRET}`).digest();
/** Lo que habla de dinero lleva otro sello: deja de valer en cuanto se apaga «Dejar que lea montos». */
const sello = (texto: string, dinero: boolean) => createHmac('sha256', llave()).update(`${dinero ? 'dinero' : 'libre'}|${texto}`).digest('base64url');
const igual = (x: string, y: string) => { const a = Buffer.from(x), b = Buffer.from(y); return a.length === b.length && timingSafeEqual(a, b); };
export const firmaValida = (texto: string, firma: string, montos: boolean): boolean => igual(sello(texto, false), firma) || (montos && igual(sello(texto, true), firma));

/** Dinero escrito o dicho, y números largos que podrían identificar a alguien. */
const DINERO = /\$|\bpesos?\b|\bd[óo]lar(es)?\b/i, IDENTIFICA = /\d[\d-]{6,}\d/;

/** La firma de un texto nuestro, o undefined si esa voz está apagada o el texto no debe salir. `dinero` = el tema es de cifras del negocio. */
export async function firmar(texto: string, dinero = false): Promise<string | undefined> {
  const e = await elevenLista(), conDinero = dinero || DINERO.test(texto);
  if (!e || IDENTIFICA.test(texto) || (!e.a.montos && conDinero)) return undefined;
  return sello(texto, conDinero);
}

/** Último paso de una respuesta de la guía: el nombre elegido en los títulos y, si se puede, la firma. */
export async function vestir(r: RespuestaEco, tema: string | null): Promise<RespuestaEco> {
  const nombre = await nombreEco(), n = (x: string) => conNombre(x, nombre), t = tema ? temaPorId.get(tema) : undefined;
  // Sin tema puede llevar lo que escribió la persona (una tarea, un nombre): eso no se firma
  const firma = t ? await firmar(r.voz, t.cifra === 'puede_eco_finanzas') : undefined;
  const temas = (l: RespuestaEco['opciones']) => l.map((x) => ({ ...x, titulo: n(x.titulo) }));
  return { ...r, titulo: t ? n(r.titulo) : r.titulo, opciones: temas(r.opciones), relacionadas: temas(r.relacionadas), ...(firma ? { firma } : {}) };
}
