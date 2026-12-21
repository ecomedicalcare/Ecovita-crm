/**
 * inf-1 (plan-informe-pacs §A3, Carlos 21-dic-2026): unidades de los campos numéricos del informe. Cada unidad pertenece
 * a una magnitud y tiene su factor a la unidad base de esa magnitud, así se convierte entre las de la misma magnitud
 * (mm ↔ cm, cm/s ↔ m/s, s ↔ ms) sin perder el valor que el médico ya escribió.
 */
export const UNIDADES_PACS = {
  mm: { magnitud: 'longitud', factor: 1 },
  cm: { magnitud: 'longitud', factor: 10 },
  ml: { magnitud: 'volumen', factor: 1 },
  cc: { magnitud: 'volumen', factor: 1 },
  'cm/s': { magnitud: 'velocidad', factor: 1 },
  'm/s': { magnitud: 'velocidad', factor: 100 },
  s: { magnitud: 'tiempo', factor: 1000 },
  ms: { magnitud: 'tiempo', factor: 1 },
  '%': { magnitud: 'porcentaje', factor: 1 },
  '°': { magnitud: 'angulo', factor: 1 },
  lpm: { magnitud: 'frecuencia', factor: 1 },
} as const;
export type UnidadPacs = keyof typeof UNIDADES_PACS;
export const LISTA_UNIDADES = Object.keys(UNIDADES_PACS) as UnidadPacs[];

/** ¿Se puede pasar de una unidad a la otra? Solo dentro de la misma magnitud. */
export const convertibles = (a: UnidadPacs, b: UnidadPacs) => UNIDADES_PACS[a].magnitud === UNIDADES_PACS[b].magnitud;

/** Redondeo decimal sin el error de coma flotante (1.005 → 1.01). */
export function redondear(v: number, decimales = 2): number {
  const f = 10 ** decimales;
  return Math.round((v + Number.EPSILON) * f) / f;
}

/** Convierte un valor entre unidades de la misma magnitud; si no son convertibles devuelve null. */
export function convertir(v: number, de: UnidadPacs, a: UnidadPacs, decimales = 2): number | null {
  if (!convertibles(de, a)) return null;
  return redondear((v * UNIDADES_PACS[de].factor) / UNIDADES_PACS[a].factor, decimales);
}

/**
 * Volumen de un elipsoide (L × A × P × 0,523) en ml, con las tres medidas en la misma unidad de longitud: tiroides,
 * próstata, vejiga, ovarios, testículos. Devuelve null si falta una medida o la unidad no es de longitud.
 */
export function volumenElipsoide(medidas: readonly (number | null)[], unidad: UnidadPacs): number | null {
  if (medidas.length !== 3 || UNIDADES_PACS[unidad].magnitud !== 'longitud') return null;
  if (medidas.some((m) => m === null || !Number.isFinite(m) || m <= 0)) return null;
  const cm = (medidas as number[]).map((m) => convertir(m, unidad, 'cm', 6) as number);
  const [a, b, c] = cm as [number, number, number];
  return redondear(a * b * c * 0.523, 1);
}

/** Número como se escribe en el informe: punto decimal y sin ceros sobrantes (4.50 → 4.5). */
export const numeroInforme = (v: number) => String(redondear(v, 2));
