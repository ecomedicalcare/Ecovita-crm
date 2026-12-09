/**
 * Nómina (docs/plan-nomina.md, nom-0): tipos y cálculos puros que comparten la web y la API. Los valores de ley viven en
 * `nomina.parametros` y `nomina.isr_escala` con su vigencia (§2a); aquí solo está cómo se usan.
 */

export type UnidadParametro = 'pct' | 'rd' | 'cantidad' | 'dias' | 'factor';
export type Verificacion = 'oficial' | 'prensa';

export interface ParametroNomina {
  clave: string;
  valor: number;
  unidad: UnidadParametro;
  vigenteDesde: string; // AAAA-MM-DD
  fuente: string;
  verificacion: Verificacion;
  nota: string | null;
}

/** Un tramo de la escala anual del ISR: cobra `fijo` + `tasa` % de lo que pase de `desde`. */
export interface TramoIsr { vigenteDesde: string; desde: number; tasa: number; fijo: number; verificacion: Verificacion }

export const CATEGORIAS_EMPRESA = ['micro', 'pequena', 'mediana', 'grande'] as const;
export type CategoriaEmpresa = (typeof CATEGORIAS_EMPRESA)[number];
export const NOMBRE_CATEGORIA: Record<CategoriaEmpresa, string> = {
  micro: 'Microempresa', pequena: 'Pequeña empresa', mediana: 'Mediana empresa', grande: 'Gran empresa',
};

export interface CategoriaVigente {
  categoria: CategoriaEmpresa;
  vigenteDesde: string;
  trabajadores: number;
  ventasAnuales: number;
}

export interface ParametrosNomina { parametros: ParametroNomina[]; isr: TramoIsr[]; categoria: CategoriaVigente | null }

const red2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

/** El valor de `clave` que regía en `fecha` (la fila más reciente con vigencia ≤ fecha), o null si no hay. */
export function parametroVigente(lista: readonly ParametroNomina[], clave: string, fecha: string): ParametroNomina | null {
  let mejor: ParametroNomina | null = null;
  for (const p of lista) {
    if (p.clave !== clave || p.vigenteDesde > fecha) continue;
    if (!mejor || p.vigenteDesde > mejor.vigenteDesde) mejor = p;
  }
  return mejor;
}

/** Los tramos de la escala del ISR que regían en `fecha`, ordenados de menor a mayor. */
export function escalaVigente(tramos: readonly TramoIsr[], fecha: string): TramoIsr[] {
  const inicio = tramos.filter((t) => t.vigenteDesde <= fecha).reduce<string | null>((m, t) => (!m || t.vigenteDesde > m ? t.vigenteDesde : m), null);
  return inicio ? tramos.filter((t) => t.vigenteDesde === inicio).sort((a, b) => a.desde - b.desde) : [];
}

/** ISR anual sobre la renta neta anual con una escala (el tramo más alto alcanzado). */
export function isrAnual(renta: number, escala: readonly TramoIsr[]): number {
  let tramo: TramoIsr | null = null;
  for (const t of escala) if (renta >= t.desde) tramo = t;
  if (!tramo || tramo.tasa === 0) return 0;
  return red2(tramo.fijo + ((renta - tramo.desde) * tramo.tasa) / 100);
}

export interface UmbralesMipyme {
  microTrabajadores: number; pequenaTrabajadores: number; medianaTrabajadores: number;
  microVentas: number; pequenaVentas: number; medianaVentas: number;
}

const porTope = (n: number, topes: [number, number, number]): CategoriaEmpresa =>
  n <= topes[0] ? 'micro' : n <= topes[1] ? 'pequena' : n <= topes[2] ? 'mediana' : 'grande';

/**
 * Categoría ante el Comité Nacional de Salarios (Ley 187-17; plan §2b): una por trabajadores y otra por ventas brutas
 * anuales; si no coinciden, predomina la superior.
 */
export function clasificarEmpresa(trabajadores: number, ventasAnuales: number, u: UmbralesMipyme): CategoriaEmpresa {
  const a = porTope(trabajadores, [u.microTrabajadores, u.pequenaTrabajadores, u.medianaTrabajadores]);
  const b = porTope(ventasAnuales, [u.microVentas, u.pequenaVentas, u.medianaVentas]);
  return CATEGORIAS_EMPRESA.indexOf(a) >= CATEGORIAS_EMPRESA.indexOf(b) ? a : b;
}

/** Los umbrales vigentes en `fecha`, o null si falta alguno en los parámetros. */
export function umbralesVigentes(lista: readonly ParametroNomina[], fecha: string): UmbralesMipyme | null {
  const v = (c: string) => parametroVigente(lista, c, fecha)?.valor;
  const r = {
    microTrabajadores: v('mipyme_micro_max_trabajadores'), pequenaTrabajadores: v('mipyme_pequena_max_trabajadores'),
    medianaTrabajadores: v('mipyme_mediana_max_trabajadores'), microVentas: v('mipyme_micro_max_ventas'),
    pequenaVentas: v('mipyme_pequena_max_ventas'), medianaVentas: v('mipyme_mediana_max_ventas'),
  };
  return Object.values(r).every((x) => x !== undefined) ? (r as UmbralesMipyme) : null;
}
