import { useRef, useState } from 'react';
import type { Preferencias } from '@ecovita/shared';
import { Boton, BotonIcono, Modal, PestanasGoo, abrirMenu, toast } from '@/kit';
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

/**
 * «Personalizar apariencia» (Carlos, 24-nov-2026) sobre las piezas del kit (auditoría 6-dic, L1): Modal con alto fijo (no
 * salta al cambiar de pestaña), PestanasGoo y Boton. «Generar tema» crea combinaciones con criterio; todo se ve en vivo y
 * se guarda en el usuario. Esc, ✕ o tocar fuera cierran; el foco no sale del modal (lo hace el Modal del kit).
 */
type Cambiar = <K extends keyof Preferencias>(k: K, v: Preferencias[K], extra?: Partial<Preferencias>) => void;
interface Props { abierto: boolean; onCerrar: () => void; prefs: Preferencias; cambiar: Cambiar; restablecer: () => void; reemplazar: (p: Preferencias) => void }
const TABS = [['colores', 'Colores', 'palette'], ['menu', 'Menú', 'list-ordered'], ['graficos', 'Gráficos', 'chart-column'], ['prefijo', 'Prefijo', 'hash'],
  ['listado', 'Listados', 'list'], ['tema', 'Tema y paleta', 'sun-moon']] as const;
type Tab = (typeof TABS)[number][0];

/** Pestañas fijas al desplazar (Carlos, 12-dic-2026): pegadas al borde de arriba del cuerpo, a todo el ancho y opacas,
 * con una franja del fondo del modal arriba y abajo para que el contenido no se vea pasar por detrás. */
const BARRA_FIJA =
  'w-full -top-6 max-md:-top-4 bg-card before:absolute before:-inset-x-6 before:-top-6 before:bottom-full before:bg-popover max-md:before:-inset-x-4 max-md:before:-top-4 after:absolute after:-inset-x-6 after:top-full after:h-4 after:bg-popover max-md:after:-inset-x-4 lg:after:h-3';

export function ModalPersonalizar({ abierto, onCerrar, prefs, cambiar, restablecer, reemplazar }: Props) {
  const { usuario } = useAuth(), conCfg = esSuperAdmin(usuario?.rol) || tienePermiso(usuario?.permisos ?? [], usuario?.rol, 'puede_ver_configuracion' as PermisoPedido);
  const [tab, setTab] = useState<Tab>('colores'), antes = useRef<Preferencias['colores'] | null>(null);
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
  const paneles: Partial<Record<Tab, React.ReactNode>> = {
    colores: <Colores prefs={prefs} cambiar={cambiar} />,
    menu: <MenuOrden prefs={prefs} cambiar={cambiar} />,
    graficos: <Graficos prefs={prefs} cambiar={cambiar} />,
    ...(conCfg ? { prefijo: <Prefijos onIr={onCerrar} /> } : {}),
    listado: <Listado prefs={prefs} cambiar={cambiar} />,
    tema: <><TemaEfectos prefs={prefs} cambiar={cambiar} /><TemaClinica prefs={prefs} reemplazar={reemplazar} /></>,
  };
  const pie = (
    <>
      <span className="inline-flex items-center gap-1">
        <Boton variante="soft" icono="sparkles" onClick={() => generar()}>Generar tema</Boton>
        <BotonIcono icono="chevron-down" etiqueta="Elegir el criterio del tema" onClick={(e) => menuGenerar(e.currentTarget)} />
      </span>
      <div className="ck-modal__foot-r">
        <Boton variante="ghost" icono="rotate-ccw" onClick={() => { antes.current = null; const previas = prefs; restablecer(); toast('ok', 'Apariencia restablecida.', { accion: { txt: 'Deshacer', fn: () => reemplazar(previas) }, ms: 8000 }); }}>Restablecer</Boton>
        <Boton variante="primary" onClick={onCerrar}>Listo</Boton>
      </div>
    </>
  );
  return (
    <Modal sinAvisoCambios abierto={abierto} onCerrar={onCerrar} tamano="lg" altoFijo icono="palette" titulo="Personalizar apariencia"
      subtitulo="Los cambios se ven al momento y se guardan en tu usuario." pie={pie}>
      <div className="ck-apilado"><PestanasGoo pegajosa className={BARRA_FIJA} etiqueta="Secciones de Personalizar" activa={tab} onCambiar={(v) => setTab(v as Tab)}
        pestanas={TABS.filter(([k]) => k !== 'prefijo' || conCfg).map(([valor, etiqueta, icono]) => ({ valor, etiqueta, icono }))} paneles={paneles} /></div>
    </Modal>
  );
}
