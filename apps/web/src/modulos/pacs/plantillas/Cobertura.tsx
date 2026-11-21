import { Link } from 'react-router-dom';
import type { CategoriaPacs, DatosPlantillasPacs } from '@ecovita/shared';
import { Icono } from '@/kit';
import * as api from '../api';
import { catDe } from './usePlantillas';

/**
 * Cobertura del catálogo: cuántos tipos de estudio de la modalidad (catálogo de Ítems) tienen al menos una plantilla
 * activa, y los que faltan agrupados por categoría, con un toque para crear su plantilla ya con el tipo elegido.
 */
export function Cobertura({ d, modalidad, tipos, cats }: { d: DatosPlantillasPacs; modalidad: string; tipos: string[]; cats: CategoriaPacs[] }) {
  const activos = new Set(d.plantillas.filter((p) => p.modalidad === modalidad && p.activa).map((p) => p.tipo));
  const con = tipos.filter((t) => activos.has(t)), sin = tipos.filter((t) => !activos.has(t)), pct = tipos.length ? Math.round((con.length / tipos.length) * 100) : 0;
  const tono = pct >= 70 ? 'var(--ck-ok, #059669)' : pct >= 35 ? 'var(--ck-warn, #d97706)' : 'var(--ck-danger, #dc2626)';
  const grupos = [...cats.map((c) => ({ n: c.nombre, col: c.color, l: sin.filter((t) => catDe(d, modalidad, t) === c.id) })),
    { n: cats.length ? 'Sin categoría' : '', col: '#64748b', l: sin.filter((t) => !cats.some((c) => c.id === catDe(d, modalidad, t))) }].filter((g) => g.l.length);
  return (
    <section className="ck-card pxp-cov">
      <h2 className="pxp-side__t"><Icono n="radar" /> Cobertura del catálogo</h2>
      <div className="pxp-cov__head">
        <span className="ck-ring pxp-cov__ring" style={{ ['--ck-p' as string]: pct, ['--c' as string]: tono }}><b>{pct}%</b></span>
        <div><b>{con.length} de {tipos.length}</b><small>tipos de estudio con plantilla activa</small></div>
      </div>
      <p className="pxp-cov__sub">{!tipos.length ? 'El catálogo de esta modalidad está vacío (módulo Ítems).' : sin.length ? `Sin plantilla activa (${sin.length}):` : 'Todos los tipos del catálogo tienen al menos una plantilla activa.'}</p>
      <div className="pxp-cov__list">{grupos.map((g) => <div key={g.n || 'todos'} className="pxp-covgrp" style={{ ['--cc' as string]: g.col }}>
        {g.n && <p className="pxp-covgrp__t"><i className="pxp-cat__dot" /> {g.n} <b>{g.l.length}</b></p>}
        <div className="pxp-covgrp__l">{g.l.slice(0, 8).map((t) => <Link key={t} className="pxp-covchip" to={api.rutas.plantilla('nueva', { modalidad, tipo: t })} title={`Crear plantilla para ${t}`}><Icono n="plus" /> {t}</Link>)}
          {g.l.length > 8 && <span className="ck-muted pxp-covmore">y {g.l.length - 8} más…</span>}</div></div>)}</div>
    </section>
  );
}

export function Consejos() {
  return (
    <section className="ck-card pxp-tip">
      <h2 className="pxp-side__t"><Icono n="lightbulb" /> Consejos</h2>
      <ul>
        <li>Escribe <b>una plantilla Normal</b> por tipo de estudio: es la que más se usa.</li>
        <li>Las <b>Patológicas</b> sirven para hallazgos frecuentes (litiasis, nódulos, BI-RADS…).</li>
        <li>Si un estudio no tiene plantilla propia, el informe muestra las de su modalidad.</li>
        <li><b>Arrastra</b> las tarjetas para ordenarlas: «Plantillas rápidas» del informe sale en ese mismo orden.</li>
        <li>Desactivar la oculta al redactar sin borrarla; la papelera se puede deshacer.</li>
      </ul>
    </section>
  );
}
