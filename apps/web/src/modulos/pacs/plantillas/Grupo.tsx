import { Link } from 'react-router-dom';
import { SECCIONES_INFORME, type CategoriaPacs, type PlantillaAdminPacs } from '@ecovita/shared';
import { Icono, abrirMenu, hace, type ItemMenu } from '@/kit';
import * as api from '../api';
import { SIN_TIPO, type Grupo as G } from './usePlantillas';
import { corto, textoPlano, vacio } from './util';
import { FilasPl } from './Filas';

/**
 * Un tipo de estudio con sus plantillas (Normales primero): en la cabecera la categoría del estudio —se cambia aquí
 * mismo, la siguen todas sus plantillas— y «Nueva para este estudio». Cada tarjeta: clasificación, estado, extracto,
 * secciones con texto, subir/bajar (el orden de «Plantillas rápidas») y su menú.
 */
export interface AccionesPl { ver: (p: PlantillaAdminPacs) => void; activar: (p: PlantillaAdminPacs) => void; papelera: (p: PlantillaAdminPacs) => void;
  mover: (p: PlantillaAdminPacs, paso: -1 | 1) => void; clasificar: (tipo: string, cat: number) => void; reordenar: (visibles: number[]) => Promise<void> }
export const CORTAS: Record<string, string> = { tecnica: 'Técnica', hallazgos: 'Hallazgos', conclusion: 'Impresión', recomendaciones: 'Recom.' };

/** Menú ⋯ de una plantilla (el mismo en tarjeta y en tabla). */
export function menuPl(b: HTMLElement, p: PlantillaAdminPacs, a: AccionesPl, modalidad: string, primera: boolean, ultima: boolean) {
  abrirMenu(b, [
    { ico: 'eye', txt: 'Vista previa del documento', fn: () => a.ver(p) },
    { ico: 'pencil', txt: 'Editar', href: api.rutas.plantilla(p.id) },
    { ico: 'copy', txt: 'Duplicar', href: api.rutas.plantilla('nueva', { dup: p.id, modalidad }) },
    !primera && { ico: 'arrow-up', txt: 'Subir', fn: () => a.mover(p, -1) },
    !ultima && { ico: 'arrow-down', txt: 'Bajar', fn: () => a.mover(p, 1) },
    '-',
    p.activa ? { ico: 'pause', txt: 'Desactivar', fn: () => a.activar(p) } : { ico: 'play', txt: 'Reactivar', fn: () => a.activar(p) },
    { ico: 'trash-2', txt: 'Enviar a la papelera', danger: true, fn: () => a.papelera(p) },
  ] as ItemMenu[]);
}

function Tarjeta({ p, primera, ultima, a, modalidad }: { p: PlantillaAdminPacs; primera: boolean; ultima: boolean; a: AccionesPl; modalidad: string }) {
  const pat = p.clasificacion === 'patologica', hall = textoPlano(p.hallazgos), conc = textoPlano(p.conclusion);
  const menu = (b: HTMLElement) => menuPl(b, p, a, modalidad, primera, ultima);
  return (
    <article className={`pxp-card${p.activa ? '' : ' is-off'}${pat ? ' is-pat' : ''}`}>
      <header className="pxp-card__h">
        <span className={`ck-tag ck-tag--${pat ? 'warn' : 'ok'}`}><Icono n={pat ? 'triangle-alert' : 'circle-check'} /> {pat ? 'Patológica' : 'Normal'}</span>
        {!p.activa && <span className="ck-tag"><Icono n="pause" /> Inactiva</span>}
        <button type="button" className="ck-iconbtn pxp-card__mas" aria-label={`Más acciones de ${p.nombre}`} onClick={(e) => menu(e.currentTarget)}><Icono n="ellipsis-vertical" /></button>
      </header>
      <button type="button" className="pxp-card__body" onClick={() => a.ver(p)} title="Vista previa del documento">
        <h4 className="pxp-card__n">{p.nombre}</h4>
        <p className="pxp-card__txt">{hall ? corto(hall, 170) : <span className="ck-muted">Sin hallazgos.</span>}</p>
        {conc && <p className="pxp-card__conc"><Icono n="stethoscope" /> {corto(conc, 100)}</p>}
      </button>
      <div className="pxp-card__secs" aria-label="Secciones con texto">{SECCIONES_INFORME.map((s) => <span key={s.k} className={`pxp-dot${vacio(p[s.k]) ? '' : ' is-on'}`}>{CORTAS[s.k]}</span>)}</div>
      <footer className="pxp-card__f">
        <small>{p.actualizado ? <><Icono n="history" /> {hace(p.actualizado)}</> : null}</small>
        <span className="pxp-card__acts">
          <button type="button" className="ck-iconbtn" disabled={primera} aria-label="Subir" title="Subir (sale antes en Plantillas rápidas)" onClick={() => a.mover(p, -1)}><Icono n="arrow-up" /></button>
          <button type="button" className="ck-iconbtn" disabled={ultima} aria-label="Bajar" title="Bajar" onClick={() => a.mover(p, 1)}><Icono n="arrow-down" /></button>
          <Link className="ck-btn ck-btn--soft ck-btn--sm" to={api.rutas.plantilla(p.id)}><Icono n="pencil" /> Editar</Link>
        </span>
      </footer>
    </article>
  );
}

export function Grupo({ g, cats, a, modalidad, filtrado, vista }: { g: G; cats: CategoriaPacs[]; a: AccionesPl; modalidad: string; filtrado: boolean; vista: 'tarjetas' | 'tabla' }) {
  const sinTipo = g.tipo === SIN_TIPO;
  const bloque = (cl: 'normal' | 'patologica') => g.plantillas.filter((p) => p.clasificacion === cl);
  return (
    <section className="ck-card pxp-grupo" style={g.cat ? { ['--cc' as string]: g.cat.color } : undefined}>
      <header className="pxp-grupo__h">
        <div className="pxp-grupo__t"><h3>{g.tipo}</h3><span className="pxp-grupo__n">{g.plantillas.length} {g.plantillas.length === 1 ? 'plantilla' : 'plantillas'}</span></div>
        {!sinTipo && cats.length > 0 && <label className="pxp-grupo__cat" title="Categoría del estudio (la siguen todas sus plantillas)"><Icono n="folder" />
          <select className="ck-select" aria-label={`Categoría de ${g.tipo}`} value={g.cat?.id ?? 0} onChange={(e) => a.clasificar(g.tipo, Number(e.target.value))}>
            <option value={0}>Sin categoría</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select></label>}
        {!sinTipo && <Link className="ck-btn ck-btn--ghost ck-btn--sm" to={api.rutas.plantilla('nueva', { modalidad, tipo: g.tipo })}><Icono n="plus" /> Nueva</Link>}
      </header>
      {vista === 'tabla' ? <FilasPl filas={(['normal', 'patologica'] as const).flatMap((cl) => { const l = bloque(cl); return l.map((p, i) => ({ p, primera: filtrado || i === 0, ultima: filtrado || i === l.length - 1 })); })} a={a} modalidad={modalidad} />
        : <div className="pxp-grid">{(['normal', 'patologica'] as const).flatMap((cl) => { const l = bloque(cl); return l.map((p, i) =>
        <Tarjeta key={p.id} p={p} a={a} modalidad={modalidad} primera={filtrado || i === 0} ultima={filtrado || i === l.length - 1} />); })}</div>}
    </section>
  );
}
