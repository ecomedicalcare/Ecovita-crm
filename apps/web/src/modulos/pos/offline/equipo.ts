import { formatoNcf } from '@ecovita/shared';
import { api } from '@/lib/api';
import { borrar, guardar, leer } from './db';

/**
 * El equipo sin conexión (pos-3): activarlo (quien puede anular facturas), traer sus bloques de números y gastarlos uno
 * a uno. Cada número se marca como usado en la base local ANTES de imprimir, para que nunca se repita; al sincronizar,
 * el equipo le dice a la API hasta dónde usó cada bloque y recibe bloques nuevos si se le acaban.
 */
export interface EquipoLocal { id: number; nombre: string; token: string }
export interface BloqueLocal { id: number; tipo: 'interno' | 'ncf'; anio: number | null; codigo: string; serie: string; desde: number; hasta: number; vence_el: string | null }
export interface EstadoBloques { modo: 'diferido' | 'serie_b'; prefijo: string; bloques: BloqueLocal[]; actualizado: number }
type Usados = Record<string, number>;

export const equipoLocal = () => leer<EquipoLocal>('equipo');
export const bloquesLocales = () => leer<EstadoBloques>('bloques');
const usados = async () => (await leer<Usados>('usados')) ?? {};

export async function activar(nombre: string) {
  const r = await api<EquipoLocal & { mensaje: string }>('/api/ventas/pos_equipo_registrar', { method: 'POST', body: JSON.stringify({ nombre }) });
  await guardar('equipo', { id: r.id, nombre: r.nombre, token: r.token });
  await sincronizar();
  return r.mensaje;
}

/** Quita el equipo de este navegador (los bloques que quedaron se cierran cuando un administrador lo revoque). */
export async function olvidar() { for (const k of ['equipo', 'bloques', 'usados']) await borrar(k); }

export async function sincronizar(): Promise<EstadoBloques & { avisos: string[] }> {
  const e = await equipoLocal();
  if (!e) throw new Error('Este equipo no está activado para cobrar sin conexión.');
  const u = await usados();
  const r = await api<{ modo: EstadoBloques['modo']; prefijo: string; bloques: (BloqueLocal & { usado_hasta: number | null })[]; avisos: string[] }>('/api/ventas/pos_bloques',
    { method: 'POST', body: JSON.stringify({ token: e.token, usados: Object.entries(u).map(([id, usado_hasta]) => ({ id: Number(id), usado_hasta })) }) });
  // Lo usado en el equipo manda sobre lo que el servidor sabía (puede ir por delante)
  const nuevo: Usados = {};
  for (const b of r.bloques) nuevo[b.id] = Math.max(u[b.id] ?? b.desde - 1, b.usado_hasta ?? b.desde - 1);
  await guardar('usados', nuevo);
  const est: EstadoBloques = { modo: r.modo, prefijo: r.prefijo, bloques: r.bloques.map(({ usado_hasta: _, ...b }) => b), actualizado: Date.now() };
  await guardar('bloques', est);
  return { ...est, avisos: r.avisos };
}

/** Cuántos números quedan por tipo («interno», o el código del NCF: B02, B01). */
export async function disponibles(): Promise<Record<string, number>> {
  const [b, u] = await Promise.all([bloquesLocales(), usados()]), out: Record<string, number> = {};
  for (const x of b?.bloques ?? []) { const k = x.tipo === 'interno' ? 'interno' : x.codigo; out[k] = (out[k] ?? 0) + Math.max(0, x.hasta - (u[x.id] ?? x.desde - 1)); }
  return out;
}

async function tomar(filtro: (b: BloqueLocal) => boolean) {
  const [b, u] = await Promise.all([bloquesLocales(), usados()]);
  const bl = (b?.bloques ?? []).filter(filtro).sort((x, y) => x.desde - y.desde).find((x) => (u[x.id] ?? x.desde - 1) < x.hasta);
  if (!bl || !b) return null;
  const n = (u[bl.id] ?? bl.desde - 1) + 1;
  await guardar('usados', { ...u, [bl.id]: n }); // se gasta antes de usarlo: nunca se repite
  return { b, bl, n };
}

export async function tomarNumero() {
  const anio = new Date().getFullYear(), r = await tomar((x) => x.tipo === 'interno' && x.anio === anio);
  return r ? `${r.b.prefijo}-${anio}-${String(r.n).padStart(5, '0')}` : null;
}

export async function tomarNcf(codigo: 'B01' | 'B02') {
  const r = await tomar((x) => x.tipo === 'ncf' && x.codigo === codigo && (!x.vence_el || x.vence_el >= new Date().toISOString().slice(0, 10)));
  // La serie trae el tipo (B02); si una secuencia vieja solo dice «B», se usa el código del comprobante
  return r ? { ncf: formatoNcf(r.bl.serie.length >= 3 ? r.bl.serie : codigo, r.n), vence: r.bl.vence_el } : null;
}
