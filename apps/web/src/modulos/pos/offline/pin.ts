import { guardar, leer } from './db';

/**
 * PIN del cajero para entrar al POS sin conexión (pos-3, plan-pos §3). Se crea con la sesión abierta y queda solo en este
 * equipo como hash PBKDF2 (SHA-256, 150 000 vueltas, sal propia). Cinco intentos fallidos bloquean el PIN 5 minutos.
 * Sin internet no hay sesión del servidor: lo vendido queda a nombre de este cajero y la API lo comprueba al subir.
 */
export interface CajeroLocal { id: number; nombre: string; sal: string; hash: string; fallos: number; bloqueado_hasta: number }
const VUELTAS = 150_000, B64 = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b)));
const deB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function derivar(pin: string, sal: Uint8Array<ArrayBuffer>) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
  return B64(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: VUELTAS }, base, 256));
}

export const cajeros = async () => (await leer<CajeroLocal[]>('cajeros')) ?? [];
export const pinValido = (pin: string) => /^\d{4,8}$/.test(pin);

export async function ponerPin(id: number, nombre: string, pin: string) {
  if (!pinValido(pin)) throw new Error('El PIN es de 4 a 8 números.');
  const sal = crypto.getRandomValues(new Uint8Array(16)), lista = (await cajeros()).filter((c) => c.id !== id);
  await guardar('cajeros', [...lista, { id, nombre, sal: B64(sal), hash: await derivar(pin, sal), fallos: 0, bloqueado_hasta: 0 }]);
}

export async function quitarPin(id: number) { await guardar('cajeros', (await cajeros()).filter((c) => c.id !== id)); }

/** Devuelve el cajero si el PIN es correcto; si no, cuenta el intento y explica por qué no entra. */
export async function verificarPin(id: number, pin: string): Promise<{ ok: true; cajero: CajeroLocal } | { ok: false; motivo: string }> {
  const lista = await cajeros(), c = lista.find((x) => x.id === id);
  if (!c) return { ok: false, motivo: 'Ese cajero no tiene PIN en este equipo.' };
  if (c.bloqueado_hasta > Date.now()) return { ok: false, motivo: `PIN bloqueado por intentos fallidos. Espera ${Math.ceil((c.bloqueado_hasta - Date.now()) / 60_000)} min.` };
  const bien = (await derivar(pin, deB64(c.sal))) === c.hash;
  const fallos = bien ? 0 : c.fallos + 1, act = { ...c, fallos: fallos >= 5 ? 0 : fallos, bloqueado_hasta: fallos >= 5 ? Date.now() + 5 * 60_000 : 0 };
  await guardar('cajeros', lista.map((x) => (x.id === id ? act : x)));
  return bien ? { ok: true, cajero: act } : { ok: false, motivo: fallos >= 5 ? 'PIN bloqueado 5 minutos por intentos fallidos.' : `PIN incorrecto (${5 - fallos} intentos más).` };
}
