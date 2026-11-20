import { autoVigentes, dxSugeridos, type DiagnosticoEval } from '@ecovita/shared';
import { useState } from 'react';
import { Autocompletar, Boton, BotonIcono, Icono, toast } from '@/kit';
import { ModalUmbrales } from '../ModalUmbrales';
import { buscarCie10 } from '../api';
import { FilaAuto, ResumenAuto, decidir } from '../Auto';
import { Seccion } from '../Seccion';
import type { Fe } from '../useFormEval';
import { Post } from './Post';

/**
 * Sección «Diagnósticos y post-evaluación» (evaluacion-2c, pasos 12 y 13 del flujo de Carlos): todos los hallazgos
 * automáticos con su decisión, los diagnósticos CIE-10 sugeridos («sin verificar»: Confirmar / Descartar), el buscador
 * CIE-10 por código o nombre, y la post-evaluación con «Generar automáticamente».
 */
export function Diagnostico({ f }: { f: Fe }) {
  const vig = autoVigentes(f.auto, f.ex.decisiones), dx = f.ex.diagnosticos;
  const sug = dxSugeridos(vig).filter((s) => !dx.some((d) => d.codigo === s.codigo) && f.ex.decisiones[`dx:${s.codigo}`] !== 'descartado');
  const descartados = dxSugeridos(vig).filter((s) => f.ex.decisiones[`dx:${s.codigo}`] === 'descartado' && !dx.some((d) => d.codigo === s.codigo));
  const poner = (l: DiagnosticoEval[]) => f.ponerEx('diagnosticos', l);
  const agregar = (d: DiagnosticoEval) => {
    if (dx.some((x) => (d.codigo && x.codigo === d.codigo) || x.nombre === d.nombre)) { toast('info', 'Ese diagnóstico ya está.'); return; }
    if (dx.length >= 20) { toast('warn', 'Máximo 20 diagnósticos.'); return; }
    poner([...dx, d]);
  };
  const [umb, setUmb] = useState(false);
  const confirmar = (codigo: string, nombre: string) => { agregar({ codigo, nombre, origen: 'auto' }); decidir(f, `dx:${codigo}`, 'confirmado'); };
  return (
    <Seccion id="diagnostico" f={f} extra={f.puedeConfig ? <Boton variante="ghost" tamano="sm" icono="sliders-horizontal" onClick={() => setUmb(true)}>Umbrales</Boton> : undefined}>
      <ModalUmbrales abierto={umb} actual={f.umb} cerrar={() => setUmb(false)} />
      <div className="ev-dx">
        <h3 className="ev-sub__t"><Icono n="sparkles" /> Hallazgos detectados en la evaluación</h3>
        {f.ro ? <ResumenAuto f={f} /> : f.auto.length ? <ul className="ev-hz__l ev-auto__l">{f.auto.map((h) => <FilaAuto key={h.clave} f={f} h={h} irSeccion />)}</ul>
          : <p className="ev-help"><Icono n="circle-check" /> Con los datos registrados no se detectan hallazgos fuera de rango. Los que agregue el médico en cada sección aparecen en «Conclusión».</p>}

        <h3 className="ev-sub__t"><Icono n="stethoscope" /> Diagnósticos (CIE-10)</h3>
        {sug.length > 0 && <ul className="ev-hz__l">
          {sug.map((s) => (
            <li key={s.codigo} className="ev-hz__i ev-dx__sug">
              <span className="ck-tag ck-tag--warn">Sin verificar</span>
              <span className="ev-hz__t"><span className="ck-code">{s.codigo}</span> {s.nombre}<small className="ev-auto__ori">Por: {s.por.join(' · ')}</small></span>
              {!f.ro && <span className="ev-auto__acts">
                <Boton variante="soft" tamano="sm" icono="check" onClick={() => confirmar(s.codigo, s.nombre)}>Confirmar</Boton>
                <Boton variante="ghost" tamano="sm" icono="x" onClick={() => decidir(f, `dx:${s.codigo}`, 'descartado')}>Descartar</Boton></span>}
            </li>))}
        </ul>}
        {dx.length > 0 ? <ul className="ev-hz__l">
          {dx.map((d, i) => (
            <li key={`${d.codigo}${i}`} className="ev-hz__i ev-dx__ok">
              <span className="ck-tag ck-tag--ok"><Icono n="check" /> {d.origen === 'auto' ? 'Confirmado' : 'Del médico'}</span>
              <span className="ev-hz__t">{d.codigo && <span className="ck-code">{d.codigo}</span>} {d.nombre}</span>
              {!f.ro && <BotonIcono icono="x" etiqueta="Quitar diagnóstico" onClick={() => { poner(dx.filter((_, j) => j !== i)); if (d.codigo) decidir(f, `dx:${d.codigo}`, null); }} />}
            </li>))}
        </ul> : !sug.length && <p className="ev-help">Sin diagnósticos registrados. Búscalos por código o nombre.</p>}
        {descartados.length > 0 && <p className="ev-help ev-help--sm"><Icono n="eye-off" /> Descartados: {descartados.map((s) => (
          <button key={s.codigo} type="button" className="ev-dx__rest" disabled={f.ro} onClick={() => decidir(f, `dx:${s.codigo}`, null)} title="Volver a sugerirlo">{s.codigo}</button>))}</p>}
        {!f.ro && <div className="ck-field ev-dx__buscar">
          <label className="ck-label" htmlFor="evCie">Agregar diagnóstico</label>
          <div className="ck-search"><Icono n="search" />
            <Autocompletar<{ codigo: string; nombre: string }> id="evCie" placeholder="Código o nombre (p. ej. I10, hipertensión, miopía)…" buscar={buscarCie10}
              pintar={(x) => <span className="ev-dx__op">{x.codigo && <span className="ck-code">{x.codigo}</span>} {x.nombre}</span>}
              elegir={(x) => agregar({ codigo: x.codigo, nombre: x.nombre, origen: 'medico' })}
              vacio={(q) => <button type="button" className="ev-dx__libre" onClick={() => agregar({ codigo: '', nombre: q.trim().slice(0, 200), origen: 'medico' })}>
                <Icono n="plus" /> Agregar «{q.trim()}» sin código</button>} />
          </div>
        </div>}
      </div>
      <Post f={f} vigentes={vig} />
    </Seccion>
  );
}
