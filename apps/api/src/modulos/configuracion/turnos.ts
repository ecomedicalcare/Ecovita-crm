import { BOOLS_TV, NUMEROS_TV, OPCIONES_TV, TEXTOS_TV, type AjustesTurnos, type DatosTurnos } from '@ecovita/shared';
import { cfgBool, cfgNum, cfgTexto } from '../acceso/config';
import type { Peticion } from '../acceso/registro';
import { papel } from '../agenda/impresos';
import { cerradoAhora } from '../agenda/tv/horario';
import { crearEnlaceTv, llamadoPrueba } from '../agenda/tv/enlace';
import { imgPara } from '../docmed/archivo';
import { cfgPuede, err, exigirCfg, s, type Quien } from './comun';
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
    ajustes: a as AjustesTurnos, logo: (await logoOscuro()) || null, token: (await cfgTexto('tv_token', '')).trim() || null, puedeLogo: cfgPuede(q, 'clinica'),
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

/**
 * El logo de la TV ya no se sube aquí (logo-2, Carlos 13-dic-2026): es el «logo para fondos oscuros» de Mi empresa ›
 * Identidad en documentos. Se muestra el que usará la pantalla, en el mismo orden que agenda/tv/estado.ts: oscuro → principal.
 * Lo cambia quien configura Mi empresa (puedeLogo), como el Brand Kit de los CRM: una sola fuente para todo.
 */
async function logoOscuro() {
  for (const k of ['clinic_logo_white_path', 'clinic_logo_path']) { const r = await imgPara((await cfgTexto(k, '')).trim()); if (r) return r; }
  return null;
}

export async function enlaceTurnos(q: Quien, p: Peticion) { exigirCfg(q, 'horarios'); return crearEnlaceTv(q, p); }
export async function pruebaTurnos(q: Quien, p: Peticion) { exigirCfg(q, 'horarios'); return llamadoPrueba(q, p); }
