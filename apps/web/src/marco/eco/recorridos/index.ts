import { PASOS_RECORRIDO, conNombre, introRecorrido, type AjustesRecorridos, type ClaveRecorrido, type Paso } from '@ecovita/shared';
import { SECCIONES, moduloPorClave, puedeVer, rutaDe, type Acceso } from '../../catalogo';
import { nombreEco } from '../identidad';

export interface Recorrido { clave: ClaveRecorrido; titulo: string; icono: string; ruta: string | null; intro: string; pasos: readonly Paso[] }
/** `textos` = las explicaciones que cambió la clínica (eco-11), por el título original del paso. */
export function recorridoDe(clave: string, textos: AjustesRecorridos['textos'] = {}): Recorrido | null {
  if (!(clave in PASOS_RECORRIDO)) return null;
  const k = clave as ClaveRecorrido, nombre = nombreEco(), suyos = textos[k] ?? {}, intro = conNombre(suyos.intro ?? introRecorrido(k), nombre);
  // El nombre va también en lo que se busca: el botón de la cabecera se llama como Eco
  const pasos = PASOS_RECORRIDO[k].map(([b, t, x]): Paso => [conNombre(b, nombre), conNombre(t, nombre), conNombre(suyos[t] ?? x, nombre)]);
  if (k === 'general') return { clave: k, titulo: 'Conoce Ecognia', icono: 'compass', ruta: null, intro, pasos };
  const m = moduloPorClave.get(k);
  return { clave: k, titulo: m?.l ?? 'Mi perfil', icono: m?.i ?? 'user', ruta: m ? rutaDe(m) : '/perfil', intro, pasos };
}

/** Los recorridos que esta persona puede hacer, en los mismos grupos y orden del menú. Los apagados no salen. */
export function gruposDe(a: Acceso, { apagados = [], textos }: Partial<Pick<AjustesRecorridos, 'apagados' | 'textos'>> = {}): { titulo: string; items: Recorrido[] }[] {
  const ver = (k: string) => { const m = moduloPorClave.get(k), r = recorridoDe(k, textos); return r && !apagados.includes(r.clave) && (!m || puedeVer(m, a)) ? [r] : []; };
  const usados = new Set<string>(['general']);
  const grupos = SECCIONES.map((s) => ({
    titulo: s.t ?? 'Para empezar',
    items: s.items.flatMap((it) => (typeof it === 'string' ? [it] : [...it.items])).flatMap((k) => (usados.has(k) ? [] : (usados.add(k), ver(k)))),
  }));
  const resto = Object.keys(PASOS_RECORRIDO).filter((k) => !usados.has(k)).flatMap(ver);
  const todos = [{ titulo: 'Para empezar', items: ver('general') }, ...grupos, { titulo: 'Tu cuenta', items: resto }];
  const juntos = new Map<string, Recorrido[]>();
  for (const g of todos) juntos.set(g.titulo, [...(juntos.get(g.titulo) ?? []), ...g.items]);
  return [...juntos].map(([titulo, items]) => ({ titulo, items })).filter((g) => g.items.length > 0);
}
