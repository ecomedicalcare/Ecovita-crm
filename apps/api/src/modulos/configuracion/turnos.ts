import { BOOLS_TV, NUMEROS_TV, OPCIONES_TV, TEXTOS_TV, type AjustesTurnos, type DatosTurnos } from '@ecovita/shared';
import { guardarArchivo } from '@/lib/archivos';
import { cfgBool, cfgNum, cfgTexto } from '../acceso/config';
import type { Peticion } from '../acceso/registro';
import { papel } from '../agenda/impresos';
import { cerradoAhora } from '../agenda/tv/horario';
import { crearEnlaceTv, llamadoPrueba } from '../agenda/tv/enlace';
import { PREFIJO_PROPIA, imgPara } from '../docmed/archivo';
import { err, exigirCfg, s, type Quien } from './comun';
import { ponerCfg, type FilaCfg } from './escribir';

/**
 * Pantalla de turnos (la parte de guardar_horarios de RONDA 12b/12c/44): mismas claves tv_*, mismos valores por defecto
 * y límites. El enlace y el llamado de prueba son los de la Agenda (agenda/tv/enlace.ts); el logo propio de la pantalla
 * se sube a la carpeta privada como los de Mi empresa.
 */
const limpio1 = (v: unknown, max: number) => s(v).replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim().slice(0, max);

export async function leerTurnos(q: Quien): Promise<DatosTurnos> {
  exigirCfg(q, 'horarios');
  const a: Record<string, unknown> = {};
  for (const [k, [, def]] of Object.entries(TEXTOS_TV)) a[k] = (await cfgTexto(k, '')).trim() || (k === 'tv_mensaje' ? await cfgTexto(k, def) : def);
  for (const [k, ops] of Object.entries(OPCIONES_TV)) { const v = await cfgTexto(k, ops[0]); a[k] = (ops as readonly string[]).includes(v) ? v : ops[0]; }
  for (const [k, [min, max, def]] of Object.entries(NUMEROS_TV)) a[k] = Math.round(await cfgNum(k, def, min, max));
  a.tv_ticket_ancho = a.tv_ticket_ancho === 58 ? 58 : 80;
  for (const [k, def] of Object.entries(BOOLS_TV)) a[k] = await cfgBool(k, def);
  a.tv_voz_velocidad = Math.max(0.7, Math.min(1.3, Number(await cfgTexto('tv_voz_velocidad', '0.9')) || 0.9));
  const p = await papel(), c = await cerradoAhora().catch(() => null);
  return {
    ajustes: a as AjustesTurnos, logo: (await imgPara(await cfgTexto('tv_logo_path', ''))) || null, token: (await cfgTexto('tv_token', '')).trim() || null,
    papel: { clinica: p.clinica, rnc: p.rnc, direccion: p.direccion, telefono: p.telefono, logo: p.logo }, abre: c?.abre ?? null,
  };
}

/** Un valor validado como en guardar_horarios (null = clave desconocida). */
function valor(k: string, v: unknown): FilaCfg | null {
  if (k in TEXTOS_TV) {
    const [max, def] = TEXTOS_TV[k as keyof typeof TEXTOS_TV], t = limpio1(v, max);
    // El título y la voz vacíos vuelven al de siempre; el mensaje vacío = sin mensaje
    return { clave: k, valor: t || (k === 'tv_titulo' || k === 'tv_voz_texto' ? def : ''), tipo: 'string' };
  }
  if (k in OPCIONES_TV) { const ops = OPCIONES_TV[k as keyof typeof OPCIONES_TV] as readonly string[]; return { clave: k, valor: ops.includes(s(v)) ? s(v) : ops[0]!, tipo: 'string' }; }
  if (k === 'tv_ticket_ancho') return { clave: k, valor: Number(v) === 58 ? '58' : '80', tipo: 'int' };
  if (k in NUMEROS_TV) {
    const [min, max, def] = NUMEROS_TV[k as keyof typeof NUMEROS_TV], n = Math.round(Number(v));
    return { clave: k, valor: String(Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : def), tipo: 'int' };
  }
  if (k in BOOLS_TV) return { clave: k, valor: v === true || v === 1 || v === '1' ? '1' : '0', tipo: 'bool' };
  if (k === 'tv_voz_velocidad') return { clave: k, valor: Math.max(0.7, Math.min(1.3, Number(String(v).replace(',', '.')) || 0.9)).toFixed(2), tipo: 'string' };
  return null;
}

export async function guardarTurnos(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigirCfg(q, 'horarios');
  const filas = Object.entries((i.ajustes ?? {}) as Record<string, unknown>).map(([k, v]) => valor(k, v)).filter((f): f is FilaCfg => !!f);
  const n = await ponerCfg(q, 'horarios', filas, 'Horarios: pantalla de turnos', p);
  return { mensaje: n ? 'Pantalla de turnos guardada.' : 'No había cambios que guardar.' };
}

export async function logoTurnos(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigirCfg(q, 'horarios');
  if (i.quitar) { await ponerCfg(q, 'horarios', [{ clave: 'tv_logo_path', valor: '', tipo: 'string' }], 'Horarios: logo de la pantalla quitado', p); return { imagen: null, mensaje: 'Logo de la pantalla quitado.' }; }
  const b64 = s(i.b64);
  if (!/^[A-Za-z0-9+/=]+$/.test(b64) || b64.length > 3_000_000) throw err('Imagen no válida (PNG, JPG o WEBP de menos de 2 MB).');
  const g = await guardarArchivo('configuracion/logos', Buffer.from(b64, 'base64'), { maxBytes: 2_097_152, aceptar: ['png', 'jpg', 'webp'] });
  await ponerCfg(q, 'horarios', [{ clave: 'tv_logo_path', valor: PREFIJO_PROPIA + g.ruta, tipo: 'string' }], 'Horarios: logo de la pantalla actualizado', p);
  return { imagen: await imgPara(PREFIJO_PROPIA + g.ruta), mensaje: 'Logo de la pantalla listo.' };
}

export async function enlaceTurnos(q: Quien, p: Peticion) { exigirCfg(q, 'horarios'); return crearEnlaceTv(q, p); }
export async function pruebaTurnos(q: Quien, p: Peticion) { exigirCfg(q, 'horarios'); return llamadoPrueba(q, p); }
