import { useEffect, useState } from 'react';

/**
 * Tema claro/oscuro: misma lógica que assets/js/theme-toggle.js del CRM PHP (ThemeManager), con las
 * mismas claves de localStorage, así que la preferencia se comparte con el CRM si están en el mismo dominio.
 *  1. Si el usuario cambió a mano → se respeta.
 *  2. Si no, de 18:00 a 6:00 → oscuro; de día, el del sistema.
 * Cada minuto, si no es manual, se vuelve a aplicar la regla automática (temaAutomatico).
 */
export type Tema = 'light' | 'dark';

const CLAVE_TEMA = 'user-theme-preference';
const CLAVE_MANUAL = 'user-theme-manual';
const HORA_OSCURO = 18;
const HORA_CLARO = 6;

const leer = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const guardar = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v);
  } catch {
    // almacenamiento bloqueado: el tema igual se aplica
  }
};

const temaSistema = (): Tema =>
  window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
const esManual = () => leer(CLAVE_MANUAL) === 'true';

/**
 * La regla de «Automático», una sola para todo el CRM (Personalizar la importa): oscuro de las 18:00 a las 6:00 y, de
 * día, el del sistema. No lee nada guardado: lo automático nunca se guarda (auditoría de interfaz, MAR-001/002).
 */
export function temaAutomatico(ahora = new Date()): Tema {
  const h = ahora.getHours();
  return h >= HORA_OSCURO || h < HORA_CLARO ? 'dark' : temaSistema();
}

function temaInicial(): Tema {
  const guardado = leer(CLAVE_TEMA) as Tema | null;
  if (esManual() && (guardado === 'dark' || guardado === 'light')) return guardado;
  return temaAutomatico();
}

let actual: Tema = 'light';

/** `silencioso`: sin el aviso «Modo oscuro activado» (lo usa «Personalizar», que en el CRM tampoco lo muestra). */
export function aplicarTema(tema: Tema, manual = false, silencioso = false) {
  if (tema === 'dark') document.documentElement.setAttribute('data-theme', 'dark');
  else document.documentElement.removeAttribute('data-theme');
  actual = tema;
  // La barra del navegador del celular sigue el fondo del tema (OSC-008)
  const fondo = getComputedStyle(document.documentElement).getPropertyValue('--ck-bg').trim();
  if (fondo) document.querySelector('meta[name="theme-color"]')?.setAttribute('content', fondo);
  // Solo se guarda lo que eligió la persona: si se guardara lo automático, el oscuro de la noche seguiría al día siguiente
  if (manual) { guardar(CLAVE_TEMA, tema); guardar(CLAVE_MANUAL, 'true'); }
  window.dispatchEvent(new CustomEvent('themechange', { detail: { theme: tema, isManual: manual, silencioso } }));
}

/** Arranca el tema antes de pintar la app (llamar una vez en main.tsx). */
export function iniciarTema() {
  aplicarTema(temaInicial());
  window.matchMedia?.('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
    if (!esManual()) aplicarTema(temaAutomatico());
  });
  window.addEventListener('storage', (e) => {
    if (e.key === CLAVE_TEMA && (e.newValue === 'dark' || e.newValue === 'light')) aplicarTema(e.newValue);
  });
  // Lo impreso siempre sale en claro: papel blanco y tinta oscura aunque el CRM esté en oscuro (OSC-002)
  window.addEventListener('beforeprint', () => document.documentElement.removeAttribute('data-theme'));
  window.addEventListener('afterprint', () => { if (actual === 'dark') document.documentElement.setAttribute('data-theme', 'dark'); });
  window.setInterval(() => {
    if (esManual()) return;
    const t = temaAutomatico();
    if (t !== actual) aplicarTema(t);
  }, 60_000);
}

export const alternarTema = () => aplicarTema(actual === 'dark' ? 'light' : 'dark', true);
export const temaActual = () => actual;

/** Hook: devuelve el tema actual y se actualiza con el evento `themechange`. */
export function useTema() {
  const [tema, setTema] = useState<Tema>(actual);
  useEffect(() => {
    const al = (e: Event) => setTema((e as CustomEvent<{ theme: Tema }>).detail.theme);
    window.addEventListener('themechange', al);
    return () => window.removeEventListener('themechange', al);
  }, []);
  return { tema, alternar: alternarTema };
}

/** Vuelve a aplicar el tema de la app con la regla de siempre (al salir de las pantallas de acceso, que usan la suya). */
export const restaurarTema = () => aplicarTema(temaInicial(), false, true);
