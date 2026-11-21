import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { PrioritarioRs } from '@ecovita/shared';
import { Icono, iniciales, nf } from '@/kit';
import { rutas } from './api';

/**
 * Pacientes prioritarios (so_obtenerPrioritarios): urgentes (requieren especialista) primero y en seguimiento (enfermo
 * sin tratamiento o con hábito tóxico activo), con sus motivos, la acción recomendada y el enlace a la evaluación.
 */
const NIVEL = { urgente: ['Urgente', 'danger', 'siren', '#dc2626'], seguimiento: ['Seguimiento', 'warn', 'search-check', '#d97706'] } as const;
const MAX = 24;

export function PrioritariosRs({ lista, verEval, ocultos = 0 }: { lista: PrioritarioRs[]; verEval: boolean; ocultos?: number }) {
  const [nivel, setNivel] = useState<'' | 'urgente' | 'seguimiento'>('');
  const [todos, setTodos] = useState(false);
  const urg = lista.filter((p) => p.nivel === 'urgente').length;
  const vis = lista.filter((p) => !nivel || p.nivel === nivel);
  const chip = (v: typeof nivel, t: string, n: number, k: string, ico?: string) => (
    <button type="button" className={`rs-chip${nivel === v ? ' is-on' : ''}`} style={{ ['--k' as string]: k }} aria-pressed={nivel === v} onClick={() => setNivel(v)}>
      {ico && <Icono n={ico} />} {t} <b>{nf(n)}</b></button>);
  return (
    <>
      <div className="rs-chips" role="group" aria-label="Filtrar prioritarios">
        {chip('', 'Todos', lista.length, 'var(--ck-acc)')}{chip('urgente', 'Urgentes', urg, '#dc2626', 'siren')}{chip('seguimiento', 'Seguimiento', lista.length - urg, '#d97706', 'search-check')}
      </div>
      <div className="rs-prios">
        {(todos ? vis : vis.slice(0, MAX)).map((p, i) => { const [t, tono, ico, color] = NIVEL[p.nivel];
          return (
            <article key={p.id} className={`rs-prio${p.nivel === 'urgente' ? ' is-urgente' : ''}`} style={{ ['--i' as string]: Math.min(i, 12), ['--k' as string]: color }}>
              <div className="rs-prio__top">
                <span className="ck-rec__ico ck-rec__ico--av" style={{ ['--k' as string]: color }}>{iniciales(p.nombre)}</span>
                <div className="rs-prio__t"><b>{p.nombre}</b>
                  <small>{[p.edad != null ? `${p.edad} años` : '', p.sexo === 'M' ? 'Masculino' : p.sexo === 'F' ? 'Femenino' : '', p.empresa ?? ''].filter(Boolean).join(' · ')}</small></div>
                <span className={`ck-tag ck-tag--${tono}`}><Icono n={ico} /> {t}</span>
              </div>
              <div className="rs-prio__motivos">{p.motivos.map((m) => <span key={m} className="rs-motivo">{m}</span>)}</div>
              <div className="rs-prio__accion"><Icono n="arrow-right" /> {p.accion}</div>
              {verEval && <Link className="rs-prio__link" to={rutas.evaluacion(p.id)}>Ver evaluación completa <Icono n="arrow-up-right" /></Link>}
            </article>);
        })}
      </div>
      {ocultos > 0 && <p className="ck-hint rs-ocultos"><Icono n="shield-check" /> Y {nf(ocultos)} persona(s) más en seguimiento que no autorizaron que la empresa las identifique: cuentan en los totales, sin nombre.</p>}
      {vis.length > MAX && <button type="button" className="ck-btn ck-btn--ghost rs-mas" onClick={() => setTodos(!todos)}>
        <Icono n={todos ? 'chevron-up' : 'chevron-down'} /> {todos ? 'Ver menos' : `Ver los ${nf(vis.length)}`}</button>}
    </>
  );
}
