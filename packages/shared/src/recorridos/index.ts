import { DESCRIPCION_MODULO } from '../ayuda.js';
import type { ClaveRecorrido } from '../eco.js';
import { CLINICO } from './clinico.js';
import { DIARIO } from './diario.js';
import { DOCUMENTOS } from './documentos.js';
import { FINANZAS } from './finanzas.js';
import { SISTEMA } from './sistema.js';
import type { Paso } from './tipos.js';

/**
 * Los textos de los recorridos (eco-3). Desde eco-9 viven aquí, y no en la web, porque la API también los necesita: es ella
 * quien le pide a ElevenLabs que los lea, y solo acepta textos que ya conoce. El tipo obliga a que estén todos.
 */
export type { Paso } from './tipos.js';
export const PASOS_RECORRIDO: Readonly<Record<ClaveRecorrido, readonly Paso[]>> = { ...DIARIO, ...CLINICO, ...DOCUMENTOS, ...FINANZAS, ...SISTEMA };

export const introRecorrido = (k: ClaveRecorrido): string =>
  (k === 'general' ? 'Te enseño en un minuto dónde está cada cosa. Puedes salir cuando quieras.' : DESCRIPCION_MODULO[k] ?? 'Te enseño esta pantalla paso a paso.');
export const FIN_RECORRIDO = 'Eso es todo. Puedes repetirlo cuando quieras.';

/** Lo que se lee en un paso (su lugar en `PASOS_RECORRIDO`), al empezar o al terminar; null si no existe. */
export type PasoDicho = number | 'intro' | 'fin';
/** `textos` = las explicaciones que cambió la clínica (eco-11), por título. */
export function dichoRecorrido(k: ClaveRecorrido, paso: PasoDicho, textos: Readonly<Record<string, string>> = {}): string | null {
  if (paso === 'intro') return textos.intro ?? introRecorrido(k);
  if (paso === 'fin') return FIN_RECORRIDO;
  const p = PASOS_RECORRIDO[k][paso];
  return p ? `${p[1]}. ${textos[p[1]] ?? p[2]}` : null;
}
