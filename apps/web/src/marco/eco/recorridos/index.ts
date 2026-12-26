import { PASOS_RECORRIDO, conNombre, introRecorrido, type ClaveRecorrido, type Paso } from '@ecovita/shared';
import { SECCIONES, moduloPorClave, puedeVer, rutaDe, type Acceso } from '../../catalogo';
import { nombreEco } from '../identidad';

export interface Recorrido { clave: ClaveRecorrido; titulo: string; icono: string; ruta: string | null; intro: string; pasos: readonly Paso[] }
export function recorridoDe(clave: string): Recorrido | null {
  if (!(clave in PASOS_RECORRIDO)) return null;
  const k = clave as ClaveRecorrido, nombre = nombreEco(), intro = introRecorrido(k);
  // El nombre va también en lo que se busca: el botón de la cabecera se llama como Eco
  const pasos = nombre === 'Eco' ? PASOS_RECORRIDO[k] : PASOS_RECORRIDO[k].map(([b, t, x]): Paso => [conNombre(b, nombre), conNombre(t, nombre), conNombre(x, nombre)]);
  if (k === 'general') return { clave: k, titulo: 'Conoce Ecognia', icono: 'compass', ruta: null, intro, pasos };
  const m = moduloPorClave.get(k);
  return { clave: k, titulo: m?.l ?? 'Mi perfil', icono: m?.i ?? 'user', ruta: m ? rutaDe(m) : '/perfil', intro, pasos };
}

/** Los recorridos que esta persona puede hacer, en los mismos grupos y orden del menú. */
export function gruposDe(a: Acceso): { titulo: string; items: Recorrido[] }[] {
  const ver = (k: string) => { const m = moduloPorClave.get(k), r = recorridoDe(k); return r && (!m || puedeVer(m, a)) ? [r] : []; };
  const usados = new Set<string>(['general']);
  const grupos = SECCIONES.map((s) => ({
    titulo: s.t ?? 'Para empezar',
    items: s.items.flatMap((it) => (typeof it === 'string' ? [it] : [...it.items])).flatMap((k) => (usados.has(k) ? [] : (usados.add(k), ver(k)))),
  }));
  const resto = Object.keys(PASOS_RECORRIDO).filter((k) => !usados.has(k)).flatMap(ver), general = recorridoDe('general')!;
  const todos = [{ titulo: 'Para empezar', items: [general] }, ...grupos, { titulo: 'Tu cuenta', items: resto }];
  const juntos = new Map<string, Recorrido[]>();
  for (const g of todos) juntos.set(g.titulo, [...(juntos.get(g.titulo) ?? []), ...g.items]);
  return [...juntos].map(([titulo, items]) => ({ titulo, items })).filter((g) => g.items.length > 0);
}

const LLAVE = 'eco-recorridos';
/** Los que ya terminó en este equipo (solo claves de módulos, nada de pacientes). */
export function hechos(): Set<string> {
  try { return new Set(JSON.parse(localStorage.getItem(LLAVE) ?? '[]') as string[]); } catch { return new Set(); }
}
export function marcarHecho(clave: string) {
  try { localStorage.setItem(LLAVE, JSON.stringify([...hechos().add(clave)])); } catch { /* sin almacenamiento: no se recuerda */ }
}
