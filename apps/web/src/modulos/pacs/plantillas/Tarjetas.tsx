import { Link } from 'react-router-dom';
import { SECCIONES_INFORME, type CategoriaPacs, type PlantillaAdminPacs } from '@ecovita/shared';
import { Icono, Paginacion, abrirMenu, fecha, hace, toast, type ItemMenu } from '@/kit';
import * as api from '../api';
import { useArrastre } from './arrastre';
import { CORTAS, type AccionesPl } from './Grupo';
import { corto, textoPlano, vacio } from './util';

/**
 * Vista Tarjetas (pl-grid de pacs-plantillas.js): cuadrícula de 12 por página en el orden de «Plantillas rápidas», que se
 * cambia ARRASTRANDO la tarjeta (o Alt + flechas, o «Mover al inicio / al final» del menú). Cada tarjeta: clasificación,
 * nombre, tipo de estudio, categoría, extracto de hallazgos, impresión, secciones con texto, fecha y acciones.
 */
export const POR_PAGINA = 12;
interface P { lista: PlantillaAdminPacs[]; pagina: number; irPagina: (n: number) => void; catDe: (p: PlantillaAdminPacs) => CategoriaPacs | null; a: AccionesPl; modalidad: string;
  reordenar: (nuevo: number[]) => Promise<void> }

function Tarjeta({ p, i, cat, a, modalidad, hueco, menu }: { p: PlantillaAdminPacs; i: number; cat: CategoriaPacs | null; a: AccionesPl; modalidad: string; hueco: boolean; menu: (b: HTMLElement) => void }) {
  const pat = p.clasificacion === 'patologica', hall = textoPlano(p.hallazgos), conc = textoPlano(p.conclusion);
  return (
    <article data-id={p.id} tabIndex={0} aria-label={`${p.nombre}. Alt más flechas para moverla`} style={{ ['--i' as string]: i }}
      className={`pxp-card is-movible${p.activa ? '' : ' is-off'}${pat ? ' is-pat' : ''}${hueco ? ' pxp-hueco' : ''}`}>
      <header className="pxp-card__h">
        <span className="pxp-card__asa" title="Arrastra para cambiar el orden (o Alt + flechas)" aria-hidden="true"><Icono n="grip-vertical" /></span>
        <span className={`ck-tag ck-tag--${pat ? 'warn' : 'ok'}`}><Icono n={pat ? 'triangle-alert' : 'circle-check'} /> {pat ? 'Patológica' : 'Normal'}</span>
        {!p.activa && <span className="ck-tag"><Icono n="pause" /> Inactiva</span>}
        <button type="button" className="ck-iconbtn pxp-card__mas" aria-label={`Más acciones de ${p.nombre}`} onClick={(e) => menu(e.currentTarget)}><Icono n="ellipsis-vertical" /></button>
      </header>
      <button type="button" className="pxp-card__body" onClick={() => a.ver(p)} title="Vista previa del documento">
        <h3 className="pxp-card__n">{p.nombre}</h3>
        <p className="pxp-card__tipo">{p.tipo || 'Sin tipo de estudio'}</p>
        {cat && <p className="pxp-card__cat" style={{ ['--cc' as string]: cat.color }}><Icono n="folder" /> {cat.nombre}</p>}
        <p className="pxp-card__txt">{hall ? corto(hall, 190) : <span className="ck-muted">Sin hallazgos.</span>}</p>
        {conc && <p className="pxp-card__conc"><Icono n="stethoscope" /> {corto(conc, 110)}</p>}
      </button>
      <div className="pxp-card__secs" aria-label="Secciones con texto">{SECCIONES_INFORME.map((s) => <span key={s.k} className={`pxp-dot${vacio(p[s.k]) ? '' : ' is-on'}`} title={`${CORTAS[s.k]}${vacio(p[s.k]) ? ' vacía' : ''}`}>{CORTAS[s.k]}</span>)}</div>
      <footer className="pxp-card__f">
        <small title={p.actualizado ? fecha(p.actualizado) : ''}>{p.actualizado ? <><Icono n="history" /> {hace(p.actualizado)}</> : null}</small>
        <span className="pxp-card__acts">
          <Link className="ck-btn ck-btn--ghost ck-btn--sm" to={api.rutas.plantilla('nueva', { dup: p.id, modalidad })} title="Duplicar" aria-label="Duplicar"><Icono n="copy" /></Link>
          <button type="button" className="ck-btn ck-btn--ghost ck-btn--sm" onClick={() => a.ver(p)} title="Vista previa del documento" aria-label="Vista previa del documento"><Icono n="eye" /></button>
          <Link className="ck-btn ck-btn--soft ck-btn--sm" to={api.rutas.plantilla(p.id)}><Icono n="pencil" /> Editar</Link>
        </span>
      </footer>
    </article>
  );
}

export function Tarjetas({ lista, pagina, irPagina, catDe, a, modalidad, reordenar }: P) {
  const total = lista.length, paginas = Math.max(1, Math.ceil(total / POR_PAGINA)), pg = Math.min(pagina, paginas), desde = (pg - 1) * POR_PAGINA;
  const pag = lista.slice(desde, desde + POR_PAGINA), porId = new Map(pag.map((p) => [p.id, p]));
  const guardar = (nuevo: number[]) => { reordenar(nuevo).then(() => toast('ok', 'Orden guardado. «Plantillas rápidas» del informe sale igual.')).catch((e) => { toast('error', (e as Error).message); dr.reponer(); }); };
  const dr = useArrastre(pag.map((p) => p.id), guardar, total > 1);
  const aPos = (id: number, pos: number) => { const l = lista.map((p) => p.id).filter((x) => x !== id); l.splice(pos, 0, id); void reordenar(l).catch((e) => toast('error', (e as Error).message)); };
  const menu = (b: HTMLElement, p: PlantillaAdminPacs) => {
    const i = lista.indexOf(p);
    abrirMenu(b, [
      { ico: 'eye', txt: 'Vista previa', fn: () => a.ver(p) },
      { ico: 'pencil', txt: 'Editar', href: api.rutas.plantilla(p.id) },
      { ico: 'copy', txt: 'Duplicar', href: api.rutas.plantilla('nueva', { dup: p.id, modalidad }) },
      i > 0 && { ico: 'arrow-up', txt: 'Mover al inicio', fn: () => aPos(p.id, 0) },
      i >= 0 && i < total - 1 && { ico: 'arrow-down', txt: 'Mover al final', fn: () => aPos(p.id, total - 1) },
      '-',
      p.activa ? { ico: 'pause', txt: 'Desactivar', fn: () => a.activar(p) } : { ico: 'play', txt: 'Reactivar', fn: () => a.activar(p) },
      { ico: 'trash-2', txt: 'Enviar a la papelera', danger: true, fn: () => a.papelera(p) },
    ] as ItemMenu[]);
  };
  return (
    <>
      <div className="pxp-cards" ref={dr.ref} {...dr.props}>
        {dr.orden.map((id, i) => { const p = porId.get(id); return p ? <Tarjeta key={id} p={p} i={i} cat={catDe(p)} a={a} modalidad={modalidad} hueco={dr.agarre === id} menu={(b) => menu(b, p)} /> : null; })}
      </div>
      {paginas > 1 && <div className="ck-card pxp-pager"><Paginacion pagina={pg} paginas={paginas} total={total} desde={desde + 1} hasta={desde + pag.length} onIr={irPagina} /></div>}
    </>
  );
}
