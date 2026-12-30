import { GRAF_DEF, LISTAS_DEF, MENU_DEF, sanearGraficos, sanearListas, sanearMenu, type GraficosPz, type ListasPz, type MenuPz } from './preferencias-extra.js';
import { CORRIENTE_DEF, sanearCorriente, type CorrientePz } from './preferencias-corriente.js';
import { fondoValido, sanearColores, sanearTam, TAM_PZ_DEF, type ClaveColorPz, type TamPz } from './preferencias-colores.js';
/**
 * Preferencias de aspecto por usuario («Personalizar») = includes/crm-prefs.php del CRM: mismos valores por defecto y la
 * misma lista blanca. Se guardan en la MISMA tabla usuario_preferencias (una fila JSON por usuario), así que lo que
 * cada usuario elige vale tanto en el CRM como en Ecovita.
 */
export interface Preferencias {
  tema: 'light' | 'dark' | 'auto';
  paleta: 'ecognia' | 'bruma' | 'marea' | 'aurora' | 'cielo' | 'marca' | 'clinica' | 'salvia' | 'sereno' | 'crepusculo' | 'marino';
  /** La paleta que el usuario marcó como suya: «Restablecer» vuelve a ella (Ecognia; el CRM PHP la ignora). */
  paleta_defecto: Exclude<Preferencias['paleta'], 'marino'>;
  sidebar: 'vidrio' | 'marino';
  /** Ítem activo del menú lateral: tinte suave del acento o relleno con el color de la paleta, como Kontab (Carlos, 7-dic-2026). */
  /** ui-marco-1 (S9): «boton» = el degradado de los botones principales. */
  sb_activo: 'suave' | 'paleta' | 'boton';
  densidad: 'compacta' | 'comoda' | 'amplia';
  contenedor: 'fluido' | 'encajado';
  /** Tamaño de la letra y de todo lo que mide en rem: «grande» sube un escalón sobre el de la pantalla (R2, 11-dic-2026). */
  tamano: 'normal' | 'grande';
  /** Cómo se navega (map-1, plan-modo-aplicaciones.md; Carlos 30-dic-2026): menú lateral o vista aplicaciones. */
  navegacion: 'lateral' | 'apps';
  corriente: boolean;
  /** Estilo y color de la corriente de fondo (25-nov-2026). */
  corriente_fx: CorrientePz;
  movimiento: boolean;
  vidrio: boolean;
  /** Personalizar apariencia: color de cada parámetro (vacío = el de la paleta), tamaños y fondos. */
  colores: Partial<Record<ClaveColorPz, string>>;
  tam: TamPz;
  fondo: string;
  fondoOtras: string;
  /** Pestañas de Personalizar: orden y visibilidad del menú, gráficos y página de listado. */
  menu: MenuPz;
  graficos: GraficosPz;
  listas: ListasPz;
}

export const PREFERENCIAS_DEFECTO: Preferencias = {
  tema: 'auto', paleta: 'ecognia', paleta_defecto: 'ecognia', sidebar: 'vidrio', sb_activo: 'suave', densidad: 'comoda', contenedor: 'fluido', tamano: 'normal', navegacion: 'lateral',
  corriente: true, corriente_fx: CORRIENTE_DEF, movimiento: true, vidrio: true, colores: {}, tam: { ...TAM_PZ_DEF }, fondo: '', fondoOtras: '', menu: MENU_DEF, graficos: GRAF_DEF, listas: LISTAS_DEF,
};

const PERMITIDOS = {
  tema: ['light', 'dark', 'auto'],
  paleta: ['ecognia', 'bruma', 'marea', 'aurora', 'cielo', 'marca', 'clinica', 'salvia', 'sereno', 'crepusculo', 'marino'],
  paleta_defecto: ['ecognia', 'bruma', 'marea', 'aurora', 'cielo', 'marca', 'clinica', 'salvia', 'sereno', 'crepusculo'],
  sidebar: ['vidrio', 'marino'],
  sb_activo: ['suave', 'paleta', 'boton'],
  densidad: ['compacta', 'comoda', 'amplia'],
  contenedor: ['fluido', 'encajado'],
  tamano: ['normal', 'grande'],
  navegacion: ['lateral', 'apps'],
} as const;

/** = crmPrefsSanear: solo claves y valores conocidos; lo demás, por defecto. */
export function sanearPreferencias(entrada: unknown): Preferencias {
  const p: Preferencias = { ...PREFERENCIAS_DEFECTO, colores: {}, tam: { ...TAM_PZ_DEF } };
  if (!entrada || typeof entrada !== 'object') return p;
  const e = entrada as Record<string, unknown>;
  for (const k of Object.keys(PERMITIDOS) as (keyof typeof PERMITIDOS)[]) {
    const v = e[k];
    if (typeof v === 'string' && (PERMITIDOS[k] as readonly string[]).includes(v)) (p as unknown as Record<string, unknown>)[k] = v;
  }
  for (const k of ['corriente', 'movimiento', 'vidrio'] as const) {
    const v = e[k];
    // filter_var(FILTER_VALIDATE_BOOLEAN) del PHP: true/"1"/"true"/"on"/"yes" → true; lo demás → false
    if (k in e) p[k] = v === true || v === 1 || (typeof v === 'string' && ['1', 'true', 'on', 'yes'].includes(v.toLowerCase()));
  }
  p.colores = sanearColores(e.colores);
  p.tam = sanearTam(e.tam);
  p.fondo = fondoValido(e.fondo);
  p.fondoOtras = fondoValido(e.fondoOtras);
  p.menu = sanearMenu(e.menu);
  p.graficos = sanearGraficos(e.graficos);
  p.listas = sanearListas(e.listas);
  p.corriente_fx = sanearCorriente(e.corriente_fx);
  return p;
}
