import { SIGNOS_VITALES, fueraDeLoPosibleSv, type ClaveSv } from './signos-vitales.js';

/**
 * Lo que un certificado exige antes de guardarse, igual en la ventana y en la API (cierre del Consultorio, 25-dic-2026).
 * Antes la API recortaba en silencio: una tensión de 500 quedaba en 300 en un documento firmado.
 */
const MARCAS = /\[(FECHA_INICIO|FECHA_FIN|DIAGNÓSTICO|REPOSO_DIAS|HORA_LLEGADA|HORA_SALIDA|MOTIVO)\]/g;
/** Datos de la plantilla sin llenar. Las otras marcas ([NOMBRE], [ARTÍCULO]…) las resuelve el PDF. */
export const porLlenarCert = (t: string) => [...new Set(t.match(MARCAS) ?? [])];

/** ¿El texto afirma que puede viajar? «apto para viajar» sin un «no» delante en la misma frase. */
export const afirmaApto = (t: string) => t.split(/[.;\n]/).some((x) => {
  const m = /\b(apt[oa]s? para viajar|fit to travel)/i.exec(x);
  return !!m && !/\b(no|not|ni|sin estar)\b/i.test(x.slice(0, m.index));
});

/** El campo de la petición de cada signo y su fila en la tabla única. El peso llega siempre en kg. */
export const SIGNOS_CERT = { sv_ta_sistolica: 'ta_sistolica', sv_ta_diastolica: 'ta_diastolica', sv_fc: 'fc', sv_resp: 'fr', sv_peso: 'peso', sv_talla: 'talla' } as const satisfies Record<string, ClaveSv>;
/** Límites para escribir un signo; el peso, en la unidad elegida. */
export function rangoCert(k: ClaveSv, unidad: 'kg' | 'lbs' = 'kg'): [number, number] {
  const { min, max } = SIGNOS_VITALES[k], f = k === 'peso' && unidad === 'lbs' ? 2.20462 : 1;
  return f === 1 ? [min, max] : [Math.ceil(min * f * 10) / 10, Math.floor(max * f)];
}

export interface RevisarCert { tipo: string; medico: unknown; apto: boolean; texto: string; reposo?: unknown; signos: Record<string, unknown> }
/** Primer motivo por el que no se puede guardar; null si todo vale. */
export function motivoCert(c: RevisarCert): string | null {
  if (!Number(c.medico)) return 'Elige el médico emisor.';
  const texto = c.texto.replace('[NO_PAC_TABLE]', '').trim();
  if (c.tipo === 'viaje' && !c.apto && (!texto || afirmaApto(texto))) return 'El certificado está marcado «No apto», pero su texto no lo dice. Escribe por qué no puede viajar.';
  const faltan = porLlenarCert(texto);
  if (faltan.length) return `Falta completar en el texto: ${faltan.join(', ')}.`;
  const dias = Number(c.reposo);
  if (c.reposo != null && c.reposo !== '' && !(Number.isInteger(dias) && dias >= 1 && dias <= 365)) return 'Los días de reposo van de 1 a 365.';
  for (const [campo, k] of Object.entries(SIGNOS_CERT)) { const m = fueraDeLoPosibleSv(k, c.signos[campo]); if (m) return m; }
  return null;
}
