import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Preferencias } from '@ecovita/shared';
import { Icono, abrirMenu, toast } from '@/kit';
import { Colores } from './Colores';
import { CRITERIOS, generarTema, type Criterio } from './generar';
import { TemaEfectos } from './TemaEfectos';
import { TemaClinica } from './TemaClinica';
import { MenuOrden } from './MenuOrden';
import { Graficos } from './Graficos';
import { Prefijos } from './Prefijos';
import { Listado } from './Listado';
import { esSuperAdmin, tienePermiso, type PermisoPedido } from '@ecovita/shared';
import { useAuth } from '@/auth/AuthContext';
import './personalizar.css';

/**
 * «Personalizar apariencia» (Carlos, 24-nov-2026, como su ejemplo): modal emergente con pestañas finas y limpias, el botón
 * «Generar tema» que crea combinaciones con criterio, «Listo» y «Restablecer valores predeterminados». Todo se ve en vivo
 * y se guarda en el usuario. Esc, ✕ o tocar fuera cierran; el foco no sale del modal.
 */
type Cambiar = <K extends keyof Preferencias>(k: K, v: Preferencias[K], extra?: Partial<Preferencias>) => void;
interface Props { abierto: boolean; onCerrar: () => void; prefs: Preferencias; cambiar: Cambiar; restablecer: () => void; reemplazar: (p: Preferencias) => void }
const TABS = [['colores', 'Colores', 'palette'], ['menu', 'Orden y visibilidad del menú', 'list-ordered'], ['graficos', 'Gráficos', 'chart-column'], ['prefijo', 'Prefijo', 'hash'],
  ['listado', 'Página de listado', 'list'], ['tema', 'Tema y paleta', 'sun-moon']] as const;

export function ModalPersonalizar({ abierto, onCerrar, prefs, cambiar, restablecer, reemplazar }: Props) {
  const { usuario } = useAuth(), conCfg = esSuperAdmin(usuario?.rol) || tienePermiso(usuario?.permisos ?? [], usuario?.rol, 'puede_ver_configuracion' as PermisoPedido);
  const [tab, setTab] = useState<(typeof TABS)[number][0]>('colores'), caja = useRef<HTMLDivElement>(null), antes = useRef<Preferencias['colores'] | null>(null);
  useEffect(() => {
    if (!abierto) return;
    const previo = document.activeElement as HTMLElement | null;
    window.setTimeout(() => caja.current?.querySelector<HTMLElement>('.pz-tab.is-on')?.focus(), 40);
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); onCerrar(); }
      if (e.key !== 'Tab' || !caja.current) return;
      const f = [...caja.current.querySelectorAll<HTMLElement>('button, input, select, [tabindex="0"]')].filter((x) => !x.hasAttribute('disabled') && x.offsetParent);
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f.at(-1)?.focus(); } else if (!e.shiftKey && document.activeElement === f.at(-1)) { e.preventDefault(); f[0]?.focus(); }
    };
    document.addEventListener('keydown', tecla);
    document.documentElement.classList.add('pz-abierto');
    return () => { document.removeEventListener('keydown', tecla); document.documentElement.classList.remove('pz-abierto'); previo?.focus?.({ preventScroll: true }); };
  }, [abierto, onCerrar]);
  if (!abierto) return null;
  const generar = (cr?: Criterio) => {
    antes.current = prefs.colores;
    const t = generarTema(cr);
    cambiar('colores', t.colores);
    toast('ok', `Tema «${t.nombre}» aplicado. Puedes ajustar cualquier color o deshacerlo.`);
  };
  const menuGenerar = (b: HTMLElement) => abrirMenu(b, [
    ...(Object.entries(CRITERIOS) as [Criterio, string][]).map(([k, l]) => ({ ico: 'sparkles', txt: `Generar: ${l}`, fn: () => generar(k) })),
    antes.current !== null && '-', antes.current !== null && { ico: 'undo-2', txt: 'Deshacer el último tema generado', fn: () => { cambiar('colores', antes.current ?? {}); antes.current = null; } },
  ]);
  return createPortal(
    <div className="pz-ov" onMouseDown={(e) => { if (e.target === e.currentTarget) onCerrar(); }}>
      <div ref={caja} className="pz-modal" role="dialog" aria-modal="true" aria-labelledby="pzTitulo">
        <header className="pz-head">
          <span className="pz-head__ico"><Icono n="palette" /></span>
          <div className="pz-head__t"><h2 id="pzTitulo">Personalizar apariencia</h2><p>Cambia los colores de la barra lateral, la barra superior y el fondo del panel.</p></div>
          <span className="pz-gen"><button type="button" className="pz-gen__b" onClick={() => generar()}><Icono n="sparkles" /> Generar tema</button>
            <button type="button" className="pz-gen__m" aria-label="Elegir el criterio del tema" onClick={(e) => menuGenerar(e.currentTarget)}><Icono n="chevron-down" /></button></span>
          <button type="button" className="pz-x" aria-label="Cerrar" onClick={onCerrar}><Icono n="x" /></button>
        </header>
        <nav className="pz-tabs" role="tablist" aria-label="Secciones de Personalizar">{TABS.filter(([k]) => k !== 'prefijo' || conCfg).map(([k, l, ic]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} className={`pz-tab${tab === k ? ' is-on' : ''}`} onClick={() => setTab(k)}><Icono n={ic} /> {l}</button>))}</nav>
        <div className="pz-body">
          {tab === 'colores' && <Colores prefs={prefs} cambiar={cambiar} />}
          {tab === 'menu' && <MenuOrden prefs={prefs} cambiar={cambiar} />}
          {tab === 'graficos' && <Graficos prefs={prefs} cambiar={cambiar} />}
          {tab === 'prefijo' && conCfg && <Prefijos onIr={onCerrar} />}
          {tab === 'listado' && <Listado prefs={prefs} cambiar={cambiar} />}
          {tab === 'tema' && <><TemaEfectos prefs={prefs} cambiar={cambiar} /><TemaClinica prefs={prefs} reemplazar={reemplazar} /></>}
        </div>
        <footer className="pz-foot">
          <button type="button" className="pz-btn is-prim" onClick={onCerrar}>Listo</button>
          <button type="button" className="pz-btn" onClick={() => { antes.current = null; restablecer(); toast('ok', 'Apariencia restablecida.'); }}>Restablecer valores predeterminados</button>
        </footer>
      </div>
    </div>,
    document.body,
  );
}
