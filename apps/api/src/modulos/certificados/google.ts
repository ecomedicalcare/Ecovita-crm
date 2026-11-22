import { cfgTexto } from '../acceso/config';
import { err } from './comun';

/**
 * Traducción con Google Translate (API v2) por lotes. Los marcadores ({N}, [NOMBRE], §S§) van protegidos con
 * class="notranslate" para que Google no los toque; los saltos de línea viajan como <br>.
 */
const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const MARCA = /\{[A-Z_]+\}|\[[A-ZÁÉÍÓÚÑ_]+\]|§S§/g;
const proteger = (t: string) => esc(t).replace(MARCA, (m) => `<span class="notranslate">${m}</span>`).replace(/\r?\n/g, '<br>');
const soltar = (t: string) => t.replace(/<span class="notranslate">\s*(.*?)\s*<\/span>/g, '$1').replace(/<br\s*\/?>\s?/gi, '\n')
  .replace(/&#39;|&#039;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
/** 'pt-br' → 'pt-BR' (como lo pide Google). */
export const codigoGoogle = (c: string) => c.replace(/-([a-z]{2})$/, (_m, r: string) => `-${r.toUpperCase()}`);

export async function claveGoogle() { return (await cfgTexto('google_translate_api_key', '')).trim(); }

/** Traduce una lista de textos (vacíos se quedan vacíos); lanza error si Google falla. */
export async function traducirLote(textos: string[], origen: string, destino: string, clave?: string): Promise<string[]> {
  const key = clave ?? (await claveGoogle());
  if (!key) throw err('No hay una API key de Google Translate configurada. Ve a Configuración → Certificados para agregarla.');
  const out = [...textos];
  const idx = textos.map((t, i) => (t.trim() ? i : -1)).filter((i) => i >= 0);
  for (let k = 0; k < idx.length; k += 100) {
    const parte = idx.slice(k, k + 100);
    const r = await fetch(`https://translation.googleapis.com/language/translate/v2?key=${encodeURIComponent(key)}`, { method: 'POST', signal: AbortSignal.timeout(30_000),
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ q: parte.map((i) => proteger(textos[i]!)), source: codigoGoogle(origen), target: codigoGoogle(destino), format: 'html' }) });
    const j = (await r.json().catch(() => ({}))) as { data?: { translations?: { translatedText?: string }[] } };
    const tr = j.data?.translations;
    if (!r.ok || !tr || tr.length !== parte.length) throw err('No se pudo traducir (falló la llamada a Google Translate).', 502, 'traduccion');
    parte.forEach((i, n) => { out[i] = soltar(tr[n]?.translatedText ?? textos[i]!); });
  }
  return out;
}
