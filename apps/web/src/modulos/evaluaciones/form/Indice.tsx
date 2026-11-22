import { useEffect, useState } from 'react';
import { SECCIONES_EVAL } from '@ecovita/shared';
import { Boton, Icono, REDUCIDO } from '@/kit';
import { estadoSec } from './avance';
import type { Fe } from './useFormEval';

/**
 * Índice «Avance del formulario» (evaluacion-medica.php): anillo con el total, cada sección con su punto de estado y la
 * sección en la que se está (en celular, barra de chips que se desplaza sola). Al tocar una sección se va a ella.
 */
export function Indice({ f }: { f: Fe }) {
  const [activa, setActiva] = useState('datos');
  useEffect(() => {
    const io = new IntersectionObserver((ents) => {
      const vis = ents.filter((e) => e.isIntersecting).sort((a, b) => Math.abs(a.boundingClientRect.top) - Math.abs(b.boundingClientRect.top));
      if (vis[0]) setActiva((vis[0].target as HTMLElement).dataset.sec ?? 'datos');
    }, { rootMargin: '-90px 0px -55% 0px' });
    document.querySelectorAll('.ev-sec[data-sec]').forEach((s) => io.observe(s));
    return () => io.disconnect();
  }, []);
  useEffect(() => { document.querySelector(`.ev-nav__item[data-sec="${activa}"]`)?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: REDUCIDO ? 'auto' : 'smooth' }); }, [activa]);
  const ir = (id: string) => {
    const s = document.getElementById(`sec-${id}`);
    if (s) window.scrollTo({ top: s.getBoundingClientRect().top + window.scrollY - (window.innerWidth <= 1100 ? 130 : 84), behavior: REDUCIDO ? 'auto' : 'smooth' });
  };
  const pct = f.prog.pct;
  return (
    <aside className="ev-nav" aria-label="Secciones del formulario">
      <div className="ev-nav__card">
        <div className="ev-nav__prog">
          <span className="ck-ring ev-nav__ring" style={{ ['--ck-p' as string]: pct }}><b>{pct}%</b></span>
          <div><b>Avance del formulario</b><small>{pct >= 100 ? 'Todo listo para finalizar' : pct >= 70 ? 'Casi completo' : 'Completa las secciones'}</small></div>
        </div>
        <ol className="ev-nav__list scroll-sutil">
          {SECCIONES_EVAL.map(([id, t], i) => { const [cls] = estadoSec(f.prog.sec[id], id); return (
            <li key={id}><button type="button" className={`ev-nav__item${activa === id ? ' is-active' : ''}`} data-sec={id} aria-current={activa === id} onClick={() => ir(id)}>
              <span className={`ev-nav__dot ${cls}`} /><span className="ev-nav__n">{i + 1}</span><span className="ev-nav__t">{t}</span>
            </button></li>); })}
        </ol>
      </div>
    </aside>
  );
}

/** Barra fija: estado de los cambios, Ctrl+S y las acciones de guardar. */
export function Barra({ f, nuevo, ocupado, guardar, cancelar }: { f: Fe; nuevo: boolean; ocupado: boolean; guardar: (e: 'borrador' | 'finalizado') => void; cancelar: () => void }) {
  return (
    <div className="ev-bar ck-barra-fija" role="region" aria-label="Acciones de la evaluación">
      <div className="ev-bar__info"><span className={`ev-bar__dot${f.sucio ? ' is-on' : ''}`} />
        <span>{f.sucio ? 'Cambios sin guardar' : nuevo ? 'Evaluación nueva' : 'Sin cambios'}</span>
        <span className="ev-bar__kbd"><kbd>Ctrl</kbd>+<kbd>S</kbd> guarda el borrador</span></div>
      <div className="ev-bar__acts">
        <Boton variante="ghost" onClick={cancelar}>Cancelar</Boton>
        <Boton variante="warn" icono="save" disabled={ocupado} onClick={() => guardar('borrador')}>Guardar borrador</Boton>
        <Boton variante="ok" icono="signature" disabled={ocupado} onClick={() => guardar('finalizado')}>Completar y firmar</Boton>
      </div>
    </div>
  );
}
