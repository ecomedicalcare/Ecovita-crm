import { useMemo } from 'react';
import type { MenuPz, Preferencias, SubmenuMenu } from '@ecovita/shared';
import { Alternar, Boton, BotonIcono, Icono } from '@/kit';
import { useAuth } from '@/auth/AuthContext';
import { SECCIONES, moduloPorClave, puedeAlguno, puedeVer } from '../catalogo';
import { NO_OCULTAR, claveSeccion, idItem, menuPersonal } from './menu';
import { Nota, Titulo } from './piezas';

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
      <li key={k} className={`flex items-center gap-2 rounded-md px-2 py-1.5 transition hover:bg-muted ${oculto ? 'opacity-55' : ''} ${extra?.esSub ? 'ml-6' : ''}`}>
        <BotonIcono icono={oculto ? 'eye-off' : 'eye'} etiqueta={fijo ? `${l}: siempre visible` : `${oculto ? 'Mostrar' : 'Ocultar'} ${l}`} disabled={fijo} aria-pressed={!oculto}
          className={`pointer-coarse:size-11 ${oculto ? '' : 'text-primary dark:text-primary-claro'}`} onClick={() => ojo(k)} />
        <Icono n={ico} className="size-4 flex-none text-muted-foreground" /><span className={`min-w-0 flex-1 truncate text-sm ${oculto ? 'line-through' : ''}`}>{l}{extra?.principal && <small className="text-xs text-muted-foreground"> · en el menú principal</small>}</span>
        <span className="flex gap-1">
          <BotonIcono icono="chevron-up" etiqueta={`Subir ${l}`} className="pointer-coarse:size-11" disabled={i === 0} onClick={() => mover(clave, ids, i, -1)} />
          <BotonIcono icono="chevron-down" etiqueta={`Bajar ${l}`} className="pointer-coarse:size-11" disabled={i === ids.length - 1} onClick={() => mover(clave, ids, i, 1)} />
          {extra?.esSub && <BotonIcono icono="chevron-right" etiqueta={`Mover ${l} al menú principal`} className="pointer-coarse:size-11" onClick={() => poner({ principal: [...m.principal, k] })} />}
          {extra?.principal && <BotonIcono icono="chevron-left" etiqueta={`Devolver ${l} a su submenú`} className="pointer-coarse:size-11" onClick={() => poner({ principal: m.principal.filter((x) => x !== k) })} />}
        </span>
      </li>);
  };
  return (
    <div className="flex flex-col gap-4">
      {/* map-1 (Carlos, 30-dic-2026): cada usuario elige cómo navega; se cambia también desde el menú y el encabezado */}
      <section className="flex flex-col gap-2"><Titulo>Navegación</Titulo>
        <Alternar etiqueta="Cómo navegas" valor={prefs.navegacion} onCambiar={(v) => cambiar('navegacion', v as Preferencias['navegacion'])}
          opciones={[{ valor: 'lateral', etiqueta: 'Menú lateral', icono: 'panel-left' }, { valor: 'apps', etiqueta: 'Aplicaciones', icono: 'layout-grid' }]} />
        <Nota>Con «Aplicaciones», en la computadora no hay barra lateral y los módulos se abren desde la cuadrícula; en el celular la última pestaña es «Apps». Con «Menú lateral», en el celular esa pestaña abre el menú.</Nota>
      </section>
      <Nota className="mt-2">Reordena y oculta los elementos del menú. Usa «›» junto a un subelemento para mostrarlo como menú principal en la barra lateral. Se ve al instante.</Nota>
      {secs.map((s, si) => {
        const clave = claveSeccion(s, si), items = s.items.filter(ve), ids = items.map(idItem);
        if (!items.length) return null;
        return (
          <section key={clave} className="flex flex-col gap-1.5"><Titulo>{s.t ?? 'Inicio'}</Titulo>
            <ul className="m-0 flex list-none flex-col gap-0.5 p-0">{items.map((it, i) => typeof it === 'string'
              ? fila(it, moduloPorClave.get(it)?.l ?? it, moduloPorClave.get(it)?.i ?? 'circle', ids, i, clave, { principal: m.principal.includes(it) })
              : <li key={it.sub}><ul className="m-0 flex list-none flex-col gap-0.5 p-0">
                {fila(it.sub, it.l, it.i, ids, i, clave)}
                {it.items.filter((k) => ve(k)).map((k, j, arr) => fila(k, moduloPorClave.get(k)?.l ?? k, moduloPorClave.get(k)?.i ?? 'circle', arr, j, `sub-${it.sub}`, { esSub: true }))}
              </ul></li>)}</ul>
          </section>);
      })}
      {(m.ocultos.length > 0 || m.principal.length > 0 || Object.keys(m.orden).length > 0) && <Boton variante="ghost" tamano="sm" className="self-start" onClick={() => cambiar('menu', { orden: {}, ocultos: [], principal: [] })}><Icono n="rotate-ccw" /> Volver al menú de siempre</Boton>}
    </div>
  );
}
