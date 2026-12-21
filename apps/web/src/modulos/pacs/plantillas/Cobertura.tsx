import { Link } from 'react-router-dom';
import type { CategoriaPacs, DatosPlantillasPacs } from '@ecovita/shared';
import { Icono } from '@/kit';
import * as api from '../api';
import { catDe } from './usePlantillas';
import { SeccionPacs } from '../comun/Bloques';
import { conVar } from '../comun/clases';

/** Tipo de estudio sin plantilla: un toque crea la suya. */
const CHIP = 'inline-flex items-center gap-1 rounded-full border border-dashed border-border px-2 py-1 text-xs text-foreground no-underline outline-none hover:border-primary focus-visible:ring-3 focus-visible:ring-ring/50 pointer-coarse:min-h-12 [&>svg]:size-3.5';

/**
 * Cobertura del catálogo: cuántos tipos de estudio de la modalidad (catálogo de Ítems) tienen al menos una plantilla
 * activa, y los que faltan agrupados por categoría, con un toque para crear su plantilla ya con el tipo elegido.
 */
export function Cobertura({ d, modalidad, tipos, cats }: { d: DatosPlantillasPacs; modalidad: string; tipos: string[]; cats: CategoriaPacs[] }) {
  const activos = new Set(d.plantillas.filter((p) => p.modalidad === modalidad && p.activa).map((p) => p.tipo));
  const con = tipos.filter((t) => activos.has(t)), sin = tipos.filter((t) => !activos.has(t)), pct = tipos.length ? Math.round((con.length / tipos.length) * 100) : 0;
  const tono = pct >= 70 ? 'var(--ck-ok)' : pct >= 35 ? 'var(--ck-warn)' : 'var(--ck-danger)';
  const grupos = [...cats.map((c) => ({ n: c.nombre, col: c.color, l: sin.filter((t) => catDe(d, modalidad, t) === c.id) })),
    { n: cats.length ? 'Sin categoría' : '', col: 'var(--ck-muted)', l: sin.filter((t) => !cats.some((c) => c.id === catDe(d, modalidad, t))) }].filter((g) => g.l.length);
  return (
    <SeccionPacs icono="radar" titulo="Cobertura del catálogo">
      <div className="flex items-center gap-4">
        <span className="ck-ring size-14 [&>b]:text-xs" ref={(el) => { conVar('--ck-p', pct)(el); conVar('--c', tono)(el); }}><b>{pct}%</b></span>
        <div className="grid gap-1"><b>{con.length} de {tipos.length}</b><small className="text-xs text-muted-foreground">tipos de estudio con plantilla activa</small></div>
      </div>
      <p className="m-0 text-sm text-muted-foreground">{!tipos.length ? 'El catálogo de esta modalidad está vacío (módulo Ítems).' : sin.length ? `Sin plantilla activa (${sin.length}):` : 'Todos los tipos del catálogo tienen al menos una plantilla activa.'}</p>
      <div className="grid gap-4">{grupos.map((g) => <div key={g.n || 'todos'} className="grid gap-2" ref={conVar('--cc', g.col)}>
        {g.n && <p className="m-0 flex items-center gap-2 text-xs font-bold"><i className="size-2 rounded-full punto-categoria" aria-hidden="true" /> {g.n} <b className="text-muted-foreground">{g.l.length}</b></p>}
        <div className="flex flex-wrap gap-1">{g.l.slice(0, 8).map((t) => <Link key={t} className={CHIP} to={api.rutas.plantilla('nueva', { modalidad, tipo: t })} title={`Crear plantilla para ${t}`}><Icono n="plus" /> {t}</Link>)}
          {g.l.length > 8 && <span className="self-center text-xs text-muted-foreground">y {g.l.length - 8} más…</span>}</div></div>)}</div>
    </SeccionPacs>
  );
}

export function Consejos() {
  return (
    <SeccionPacs icono="lightbulb" titulo="Consejos">
      <ul className="m-0 grid gap-2 pl-4 text-sm leading-relaxed text-muted-foreground">
        <li>Escribe <b>una plantilla Normal</b> por tipo de estudio: es la que más se usa.</li>
        <li>Las <b>Patológicas</b> sirven para hallazgos frecuentes (litiasis, nódulos, BI-RADS…).</li>
        <li>Si un estudio no tiene plantilla propia, el informe muestra las de su modalidad.</li>
        <li><b>Arrastra</b> las tarjetas para ordenarlas: «Plantillas rápidas» del informe sale en ese mismo orden.</li>
        <li>Desactivar la oculta al redactar sin borrarla; la papelera se puede deshacer.</li>
      </ul>
    </SeccionPacs>
  );
}
