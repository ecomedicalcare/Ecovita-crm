import type { RegionMapa } from './mapa-catalogo.js';

/**
 * map-6 · El mapeo va con su Doppler (decisiones de Carlos, 31-dic-2026: «Procede»). El mapeo no es un examen aparte:
 * es el mismo Doppler con un protocolo extendido, en la misma sesión, y su mapa sale en el informe de ese Doppler.
 * Cada ítem vascular dice su región y su sistema (arterial, venoso o ambos): así un «Mapeo venoso MI» se pega al
 * «Doppler venoso MI» de la misma factura o cita, y su mapa se abre solo en ese estudio. Funciones puras con pruebas.
 */
export const SISTEMAS_VASCULARES = ['arterial', 'venoso', 'ambos'] as const;
export type SistemaVascular = (typeof SISTEMAS_VASCULARES)[number];
export const sistemaVascular = (v: unknown): SistemaVascular | null =>
  (SISTEMAS_VASCULARES as readonly string[]).includes(String(v)) ? (v as SistemaVascular) : null;
export const NOMBRE_SISTEMA: Record<SistemaVascular, string> = { arterial: 'arterial', venoso: 'venoso', ambos: 'arterial y venoso' };

/** Una línea de factura o un estudio de la cita, con lo vascular de su ítem. */
export interface LineaVascular {
  id: number;
  /** Región del mapa si el ítem es un mapeo (`items.mapeo_region`). */
  mapeo: RegionMapa | null;
  /** Región del Doppler si el ítem es un Doppler (`items.vascular_region`, sin mapeo). */
  doppler: RegionMapa | null;
  sistema: SistemaVascular | null;
  /** Unidades (cada unidad de mapeo pide su Doppler). */
  cant?: number;
}

/** Un mapeo y un Doppler van juntos si son de la misma región y su sistema coincide (sin sistema o «ambos» sirven para todo). */
export function compatibles(mapeo: SistemaVascular | null, doppler: SistemaVascular | null): boolean {
  return !mapeo || !doppler || mapeo === 'ambos' || doppler === 'ambos' || mapeo === doppler;
}
const exacto = (a: SistemaVascular | null, b: SistemaVascular | null) => !!a && a === b;

export interface Pareo { mapeo: number; doppler: number }
export interface ResultadoPareo { pares: Pareo[]; sueltos: number[] }

/**
 * Empareja cada unidad de mapeo con un Doppler libre: primero el del mismo sistema, después uno compatible. Un Doppler
 * lleva un solo mapeo por unidad (así cuadra lo cobrado con lo hecho). Los mapeos sin Doppler salen en `sueltos`.
 */
export function emparejarMapeos(lineas: LineaVascular[]): ResultadoPareo {
  const libres = lineas.filter((l) => l.doppler && !l.mapeo).flatMap((l) => Array.from({ length: Math.max(1, l.cant ?? 1) }, () => l));
  const pares: Pareo[] = [], sueltos: number[] = [];
  for (const m of lineas.filter((l) => l.mapeo)) {
    for (let u = 0; u < Math.max(1, m.cant ?? 1); u++) {
      const misma = libres.filter((d) => d.doppler === m.mapeo);
      const d = misma.find((x) => exacto(m.sistema, x.sistema)) ?? misma.find((x) => compatibles(m.sistema, x.sistema));
      if (!d) { sueltos.push(m.id); continue; }
      libres.splice(libres.indexOf(d), 1);
      pares.push({ mapeo: m.id, doppler: d.id });
    }
  }
  return { pares, sueltos };
}

/** Los sistemas con que empieza el mapa: los del mapeo (o del Doppler si el mapeo no lo dice); null = que elija el médico. */
export function sistemasDelMapa(mapeo: SistemaVascular | null, doppler: SistemaVascular | null): ('venoso' | 'arterial')[] | null {
  const s = mapeo && mapeo !== 'ambos' ? mapeo : doppler && doppler !== 'ambos' ? doppler : mapeo === 'ambos' ? 'ambos' : null;
  return s === 'ambos' ? ['venoso', 'arterial'] : s ? [s] : null;
}
