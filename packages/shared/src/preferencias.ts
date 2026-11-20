/**
 * Preferencias de aspecto por usuario («Personalizar») = includes/crm-prefs.php del CRM: mismos valores por defecto y la
 * misma lista blanca. Se guardan en la MISMA tabla usuario_preferencias (una fila JSON por usuario), así que lo que
 * cada usuario elige vale tanto en el CRM como en Ecovita.
 */
export interface Preferencias {
  tema: 'light' | 'dark' | 'auto';
  paleta: 'cielo' | 'marca' | 'clinica' | 'salvia' | 'sereno' | 'crepusculo' | 'marino';
  /** La paleta que el usuario marcó como suya: «Restablecer» vuelve a ella (Ecognia; el CRM PHP la ignora). */
  paleta_defecto: Exclude<Preferencias['paleta'], 'marino'>;
  sidebar: 'vidrio' | 'marino';
  densidad: 'compacta' | 'comoda' | 'amplia';
  contenedor: 'fluido' | 'encajado';
  corriente: boolean;
  movimiento: boolean;
  vidrio: boolean;
}

export const PREFERENCIAS_DEFECTO: Preferencias = {
  tema: 'auto', paleta: 'cielo', paleta_defecto: 'cielo', sidebar: 'vidrio', densidad: 'comoda', contenedor: 'fluido',
  corriente: true, movimiento: true, vidrio: true,
};

const PERMITIDOS = {
  tema: ['light', 'dark', 'auto'],
  paleta: ['cielo', 'marca', 'clinica', 'salvia', 'sereno', 'crepusculo', 'marino'],
  paleta_defecto: ['cielo', 'marca', 'clinica', 'salvia', 'sereno', 'crepusculo'],
  sidebar: ['vidrio', 'marino'],
  densidad: ['compacta', 'comoda', 'amplia'],
  contenedor: ['fluido', 'encajado'],
} as const;

/** = crmPrefsSanear(): solo claves y valores conocidos; lo demás, por defecto. */
export function sanearPreferencias(entrada: unknown): Preferencias {
  const p = { ...PREFERENCIAS_DEFECTO };
  if (!entrada || typeof entrada !== 'object') return p;
  const e = entrada as Record<string, unknown>;
  for (const k of Object.keys(PERMITIDOS) as (keyof typeof PERMITIDOS)[]) {
    const v = e[k];
    if (typeof v === 'string' && (PERMITIDOS[k] as readonly string[]).includes(v)) (p as Record<string, unknown>)[k] = v;
  }
  for (const k of ['corriente', 'movimiento', 'vidrio'] as const) {
    const v = e[k];
    // filter_var(FILTER_VALIDATE_BOOLEAN) del PHP: true/"1"/"true"/"on"/"yes" → true; lo demás → false
    if (k in e) p[k] = v === true || v === 1 || (typeof v === 'string' && ['1', 'true', 'on', 'yes'].includes(v.toLowerCase()));
  }
  return p;
}
