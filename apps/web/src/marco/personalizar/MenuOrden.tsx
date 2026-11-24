import { useMemo } from 'react';
import type { MenuPz, Preferencias, SubmenuMenu } from '@ecovita/shared';
import { Icono } from '@/kit';
import { useAuth } from '@/auth/AuthContext';
import { SECCIONES, moduloPorClave, puedeAlguno, puedeVer } from '../catalogo';
import { NO_OCULTAR, claveSeccion, idItem, menuPersonal } from './menu';

/**
 * Pestaña «Orden y visibilidad del menú» (ejemplo de Carlos): por sección, cada elemento con el ojo (mostrar u ocultar),
 * ↑ ↓ para moverlo y «›» para sacar un subelemento al menú principal (o «‹» para devolverlo a su submenú). En vivo.
 */
interface Props { prefs: Preferencias; cambiar: <K extends keyof Preferencias>(k: K, v: Preferencias[K]) => void }

export function MenuOrden({ prefs, cambiar }: Props) {
  const { usuario } = useAuth(), acceso = useMemo(() => ({ permisos: usuario?.permisos ?? [], rol: usuario?.rol }), [usuario]);
  const m = prefs.menu, poner = (n: Partial<MenuPz>) => cambiar('menu', { ...m, ...n });
  // Todo en el orden elegido, también lo oculto (para poder volver a mostrarlo)
  const secs = menuPersonal(SECCIONES, { ...m, ocultos: [] });
  const ve = (it: string | SubmenuMenu) => (typeof it === 'string' ? (() => { const x = moduloPorClave.get(it); return !!x && puedeVer(x, acceso); })() : puedeAlguno(it.p, acceso));
  const mover = (clave: string, ids: string[], i: number, d: -1 | 1) => {
    const j = i + d; if (j < 0 || j >= ids.length) return;
    const n = [...ids]; [n[i], n[j]] = [n[j]!, n[i]!]; poner({ orden: { ...m.orden, [clave]: n } });
  };
  const ojo = (k: string) => poner({ ocultos: m.ocultos.includes(k) ? m.ocultos.filter((x) => x !== k) : [...m.ocultos, k] });
  const fila = (k: string, l: string, ico: string, ids: string[], i: number, clave: string, extra?: { sub?: boolean; principal?: boolean; esSub?: boolean }) => {
    const oculto = m.ocultos.includes(k), fijo = NO_OCULTAR.includes(k);
    return (
      <li key={k} className={`pz-mn${oculto ? ' is-off' : ''}${extra?.esSub ? ' is-sub' : ''}`}>
        <button type="button" className="pz-mn__ojo" disabled={fijo} aria-pressed={!oculto} aria-label={`${oculto ? 'Mostrar' : 'Ocultar'} ${l}`} title={fijo ? 'Siempre visible' : oculto ? 'Mostrar' : 'Ocultar'} onClick={() => ojo(k)}><Icono n={oculto ? 'eye-off' : 'eye'} /></button>
        <Icono n={ico} /><span className="pz-mn__l">{l}{extra?.principal && <small> · en el menú principal</small>}</span>
        <span className="pz-mn__acc">
          <button type="button" aria-label={`Subir ${l}`} disabled={i === 0} onClick={() => mover(clave, ids, i, -1)}><Icono n="chevron-up" /></button>
          <button type="button" aria-label={`Bajar ${l}`} disabled={i === ids.length - 1} onClick={() => mover(clave, ids, i, 1)}><Icono n="chevron-down" /></button>
          {extra?.esSub && <button type="button" title="Mover al menú principal" aria-label={`Mover ${l} al menú principal`} onClick={() => poner({ principal: [...m.principal, k] })}><Icono n="chevron-right" /></button>}
          {extra?.principal && <button type="button" title="Devolver a su submenú" aria-label={`Devolver ${l} a su submenú`} onClick={() => poner({ principal: m.principal.filter((x) => x !== k) })}><Icono n="chevron-left" /></button>}
        </span>
      </li>);
  };
  return (
    <div className="pz-menu">
      <p className="pz-nota">Reordena y oculta los elementos del menú. Usa «›» junto a un subelemento para mostrarlo como menú principal en la barra lateral. Se ve al instante.</p>
      {secs.map((s, si) => {
        const clave = claveSeccion(s, si), items = s.items.filter(ve), ids = items.map(idItem);
        if (!items.length) return null;
        return (
          <section key={clave} className="pz-menu__sec"><h6>{s.t ?? 'Inicio'}</h6>
            <ul>{items.map((it, i) => typeof it === 'string'
              ? fila(it, moduloPorClave.get(it)?.l ?? it, moduloPorClave.get(it)?.i ?? 'circle', ids, i, clave, { principal: m.principal.includes(it) })
              : <li key={it.sub} className="pz-mn__grupo"><ul>
                {fila(it.sub, it.l, it.i, ids, i, clave)}
                {it.items.filter((k) => ve(k)).map((k, j, arr) => fila(k, moduloPorClave.get(k)?.l ?? k, moduloPorClave.get(k)?.i ?? 'circle', arr, j, `sub-${it.sub}`, { esSub: true }))}
              </ul></li>)}</ul>
          </section>);
      })}
      {(m.ocultos.length > 0 || m.principal.length > 0 || Object.keys(m.orden).length > 0) && <button type="button" className="pz-link" onClick={() => cambiar('menu', { orden: {}, ocultos: [], principal: [] })}><Icono n="rotate-ccw" /> Volver al menú de siempre</button>}
    </div>
  );
}
