import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import { trasPintar } from '@/lib/trasPintar';
import { sinMovimiento } from '../formato';
import { Bandera } from '../Bandera';
import { Icono } from '../Icono';
import { useScrollHint } from '../useScrollHint';
import { crearMovimiento, tactil } from './movimiento';
import { BARRA_SECCIONES, ICONO_SECCIONES, NAV_SECCIONES, TAB_SECCIONES, esSecciones, marcarOrden, repartir } from './secciones';
import { abrirMenu } from '../Menu';
import { useMedia } from '../useMedia';

/**
 * Pestañas líquidas = CK.Goo(bar, {panes, onChange, url}) del CRM (Pacientes › ver, Agenda, Certificados…).
 * Mismo HTML (.ck-goo > svg filtro + nav.ck-goo__tabs > .ck-goo__layer[pill + 3 gotas] + .ck-goo__tab) y mismo efecto.
 * Si se pasan `paneles`, el panel nuevo aparece con el revelado circular desde la pestaña.
 */
export interface PestanaGoo {
  valor: string;
  etiqueta: string;
  /** Nombre corto para la rejilla de íconos del celular, cuando el nombre no cabe en su celda (nom-7d). */
  corta?: string;
  icono?: string;
  /** Código ISO del país: la pestaña lleva su bandera (p. ej. los idiomas de Plantillas de certificados). */
  bandera?: string;
  color?: string;
  contador?: number | string;
  /** Punto de aviso: 'warn' (ámbar) o 'danger' (rojo). */
  aviso?: 'warn' | 'danger';
}

interface Props {
  pestanas: PestanaGoo[];
  activa: string;
  onCambiar: (valor: string) => void;
  paneles?: Record<string, ReactNode>;
  /** Lo que va entre la barra y los paneles, igual en todas las secciones (sus cifras): encabezado → secciones → cifras →
   *  contenido (app-7 P1, Carlos 13-dic-2026). */
  entre?: ReactNode;
  /** Sin `paneles`: id de lo que las pestañas filtran (su lista), para lectores de pantalla y para bajar hasta ahí en el
   *  celular al cambiar de sección (Carlos, 13-dic-2026). */
  controla?: string;
  /** Guarda la pestaña en ?<url>=valor (sin recargar), como la opción `url` del CRM. */
  url?: string;
  pegajosa?: boolean;
  etiqueta?: string;
  /** Pestañas centradas en su barra (ventanas de emitir; Carlos): sin escribir la clase del kit en el módulo. */
  centro?: boolean;
  className?: string;
}

/** Filtro SVG «metaball» = CK.gooFiltro(id). */
// En táctil, menos desenfoque (5 en vez de 7): la misma gota, con menos trabajo por cuadro
const Filtro = ({ id, suave }: { id: string; suave: boolean }) => (
  <svg className="ck-goo__svg" width="0" height="0" aria-hidden="true" focusable="false">
    <defs>
      <filter id={id} x="-20%" y="-60%" width="140%" height="220%" colorInterpolationFilters="sRGB">
        <feGaussianBlur in="SourceGraphic" stdDeviation={suave ? 5 : 7} result="blur" />
        <feColorMatrix in="blur" mode="matrix" values={suave ? '1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 18 -7' : '1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9'} result="goo" />
        <feComposite in="SourceGraphic" in2="goo" operator="atop" />
      </filter>
    </defs>
  </svg>
);

export function PestanasGoo({ pestanas, activa, onCambiar, paneles, entre, controla, url, pegajosa, etiqueta, centro, className = '' }: Props) {
  const filtroId = `goo${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const bar = useRef<HTMLDivElement>(null);
  const nav = useRef<HTMLElement>(null);
  const layer = useRef<HTMLSpanElement>(null);
  const pill = useRef<HTMLElement>(null);
  const panes = useRef<Record<string, HTMLDivElement | null>>({});
  const mov = useRef<ReturnType<typeof crearMovimiento> | null>(null);
  const previa = useRef<string | null>(null);
  const pista = useScrollHint(nav, bar);
  // Módulo abierto desde Apps en el celular: secciones como íconos del color del módulo (app-4b)
  const [secciones, setSecciones] = useState(false);
  const conIconos = pestanas.every((p) => p.icono);
  useLayoutEffect(() => {
    const si = esSecciones(bar.current!, conIconos);
    setSecciones(si);
    return si ? marcarOrden(bar.current!) : undefined;
  }, [conIconos]);
  // La rejilla (y con ella «Más») solo existe en el celular: en tablet y escritorio siguen todas las pestañas
  const celular = useMedia('(width < 48rem)');
  const { visibles, resto } = repartir(pestanas, activa, secciones && celular);

  // Cada pestaña nombra su panel (o la lista que filtra) y cada panel su pestaña, para lectores de pantalla
  const idT = (v: string) => `${filtroId}-t${pestanas.findIndex((p) => p.valor === v)}`;
  const idP = (v: string) => `${filtroId}-p${pestanas.findIndex((p) => p.valor === v)}`;
  const seguir = useRef(false);
  seguir.current = secciones && celular;

  const tabDe = (v: string | null) => nav.current?.querySelector<HTMLElement>(`.ck-goo__tab[data-v="${CSS.escape(v ?? '')}"]`);

  // Montaje: piezas, modo simple si no hay soporte del filtro, medidas
  useLayoutEffect(() => {
    const b = bar.current!;
    const drops = [...b.querySelectorAll<HTMLElement>('.ck-goo__drop')];
    mov.current = crearMovimiento({ bar: b, nav: nav.current!, layer: layer.current!, pill: pill.current!, drops, filtro: `url(#${filtroId})` });
    // Sin efecto liquid (movimiento reducido o navegador sin filtros SVG): pastilla simple y sin filtro
    if (sinMovimiento() || !CSS.supports('filter', `url(#${filtroId})`)) b.classList.add('is-plain');
    // El filtro se pone solo mientras algo se mueve (movimiento.ts): quieto le costaba un cálculo por cuadro
    const medir = () => mov.current?.posicionar(tabDe(previa.current));
    const ro = new ResizeObserver(medir);
    ro.observe(nav.current!);
    // Sin esperar document.fonts.ready (8-dic-2026): Ecognia usa la letra del sistema, y leerlo al montar obligaba a
    // calcular los estilos a mitad del arranque. El ResizeObserver ya remide si algo cambia de tamaño.
    window.addEventListener('load', medir);
    // La pastilla está oculta hasta «is-ready»: se mide después del primer pintado, así no retrasa el título
    const cancelar = trasPintar(() => {
      medir();
      b.classList.add('is-ready');
      pista.current?.revelar(tabDe(previa.current));
    });
    return () => {
      ro.disconnect();
      window.removeEventListener('load', medir);
      cancelar();
    };
  }, [filtroId, pista]);

  // Cambio de pestaña: la primera vez se fija sin animar; después se estira y se revela el panel
  useLayoutEffect(() => {
    const m = mov.current!;
    const hacia = tabDe(activa);
    if (!hacia) return;
    if (previa.current === null) {
      Object.entries(panes.current).forEach(([k, p]) => {
        if (!p) return;
        p.hidden = k !== activa;
        p.classList.toggle('is-active', k === activa);
      });
      previa.current = activa; // la posición la pone el montaje después de pintar (trasPintar)
      // doc-2b: si las pestañas llegan después del montaje (datos que cargan), la pastilla se pone aquí
      if (bar.current?.classList.contains('is-ready')) m.posicionar(hacia);
      return;
    }
    if (previa.current === activa) return;
    const desde = tabDe(previa.current);
    // BTN-3 (res-8): si la pastilla aún se mueve, sale desde donde está ahora (un segundo toque ya no se pierde)
    const cD = m.animando() ? m.caja(pill.current!) : m.caja(desde ?? hacia);
    const cH = m.caja(hacia);
    const pv = panes.current[previa.current] ?? null;
    previa.current = activa;
    m.centrar(hacia);
    m.soltar(hacia);
    m.estirar(cD, cH, () => m.posicionar(tabDe(activa)));
    if (paneles) m.revelar(pv, panes.current[activa] ?? null, cH);
    // En el celular, si lo que cambió quedó bajo el pliegue (tras cifras o pulso), se baja hasta ahí
    const dest = paneles ? panes.current[activa] : controla ? document.getElementById(controla) : null;
    if (seguir.current && dest && dest.getBoundingClientRect().top > window.innerHeight * 0.6) {
      requestAnimationFrame(() => dest.scrollIntoView({ block: 'start', behavior: sinMovimiento() ? 'auto' : 'smooth' }));
    }
    if (url) {
      try {
        const u = new URL(location.href);
        u.searchParams.set(url, activa);
        history.replaceState(history.state, '', u);
        window.dispatchEvent(new Event('crm:url')); // el menú propio de la vista Aplicaciones marca la sección
      } catch {
        // sin historial
      }
    }
    // doc-2b: también cuando llegan las pestañas (las de idioma se arman al cargar los datos)
  }, [activa, paneles, url, controla, pestanas.length > 0]); // eslint-disable-line react-hooks/exhaustive-deps

  // La pestaña activa cambia de ancho cuando le sale o le crece el número: la pastilla la sigue (la barra mide igual)
  const medidas = pestanas.map((p) => `${p.etiqueta}·${p.contador ?? ''}`).join('|');
  useLayoutEffect(() => {
    if (bar.current?.classList.contains('is-ready') && !mov.current?.animando()) mov.current?.posicionar(tabDe(previa.current));
  }, [medidas]); // eslint-disable-line react-hooks/exhaustive-deps

  const elegir = (v: string) => {
    if (v === activa) return;
    onCambiar(v);
  };

  const teclado = (e: KeyboardEvent<HTMLElement>) => {
    const ts = [...(nav.current?.querySelectorAll<HTMLElement>('[role=tab]') ?? [])];
    const i = ts.indexOf(document.activeElement as HTMLElement);
    if (i < 0) return;
    let j: number | null = null;
    if (e.key === 'ArrowRight') j = (i + 1) % ts.length;
    else if (e.key === 'ArrowLeft') j = (i - 1 + ts.length) % ts.length;
    else if (e.key === 'Home') j = 0;
    else if (e.key === 'End') j = ts.length - 1;
    if (j == null) return;
    e.preventDefault();
    ts[j]!.focus();
    const v = visibles[j]?.valor; // «Más» (la última) solo recibe el foco: se abre con Intro o Espacio
    if (v != null) elegir(v);
  };

  const sobre = (el: EventTarget) => {
    const t = (el as HTMLElement).closest<HTMLElement>('.ck-goo__tab');
    if (t) mov.current?.buscar(t, tabDe(activa));
  };
  const soltar = () => mov.current?.soltar(tabDe(activa));

  return (
    <>
      <div ref={bar} className={`ck-goo ${pegajosa ? 'ck-goo--sticky' : ''}${pestanas.length <= 3 ? ' is-pocas' : ''} ${secciones ? BARRA_SECCIONES : ''}${centro ? ' ck-goo--centro' : ''} ${className}`}>
        <Filtro id={filtroId} suave={tactil()} />
        <nav
          ref={nav}
          className={`ck-goo__tabs ${secciones ? NAV_SECCIONES : ''}`}
          role="tablist"
          aria-label={etiqueta}
          onKeyDown={teclado}
          onMouseOver={(e) => sobre(e.target)}
          // Con el dedo no hay «pasar por encima»: la pastilla sale hacia la pestaña al apoyar, antes del clic (mov-8, T2)
          onPointerDown={(e) => e.pointerType !== 'mouse' && sobre(e.target)}
          onMouseLeave={soltar}
          onFocus={(e) => sobre(e.target)}
          onBlur={soltar}
        >
          <span ref={layer} className="ck-goo__layer" aria-hidden="true">
            <i ref={pill} className="ck-goo__pill" />
            <i className="ck-goo__drop" />
            <i className="ck-goo__drop" />
            <i className="ck-goo__drop" />
          </span>
          {visibles.map((p) => {
            const on = p.valor === activa;
            const n = p.contador;
            return (
              <button
                key={p.valor}
                type="button"
                role="tab"
                id={idT(p.valor)}
                aria-controls={paneles ? idP(p.valor) : controla}
                className={`ck-goo__tab ${on ? 'is-active' : ''} ${secciones ? TAB_SECCIONES : ''}`}
                data-v={p.valor}
                aria-selected={on}
                tabIndex={on ? 0 : -1}
                style={p.color ? ({ '--tc': p.color } as CSSProperties) : undefined}
                onClick={() => elegir(p.valor)}
              >
                {p.icono && (secciones ? <span className={ICONO_SECCIONES}><Icono n={p.icono} /></span> : <Icono n={p.icono} />)}
                {p.bandera && <Bandera pais={p.bandera} />}
                {secciones && celular && p.corta ? <span aria-label={p.etiqueta}>{p.corta}</span> : <span>{p.etiqueta}</span>}
                <span className={`ck-goo__n ${Number(n) > 0 ? 'has' : ''}`}>{/* En el celular la insignia es roja, de «algo que atender»: un 0 ahí no dice nada */}{n != null && n !== 0 && !(secciones && celular && n === '0') ? n : ''}</span>
                {p.aviso && <i className="ck-goo__dot" data-k={p.aviso} />}
              </button>
            );
          })}
          {resto.length > 0 && (
            <button type="button" role="tab" aria-selected={false} aria-haspopup="menu" tabIndex={-1} aria-label={`Más secciones (${resto.length})`}
              className={`ck-goo__tab ${TAB_SECCIONES}`}
              onClick={(e) => abrirMenu(e.currentTarget, resto.map((p) => ({ txt: p.etiqueta, ico: p.icono, fn: () => elegir(p.valor) })))}>
              <span className={ICONO_SECCIONES}><Icono n="ellipsis" /></span>
              <span>Más</span>
              <span className="ck-goo__n" />
            </button>
          )}
        </nav>
      </div>
      {entre}
      {paneles &&
        Object.entries(paneles).map(([v, contenido]) => (
          <div key={v} ref={(el) => void (panes.current[v] = el)} role="tabpanel" data-pane={v} id={idP(v)} aria-labelledby={idT(v)} tabIndex={0}>
            {contenido}
          </div>
        ))}
    </>
  );
}
