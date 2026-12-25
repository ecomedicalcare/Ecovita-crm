import { autoVigentes, dxSugeridos, type DiagnosticoEval } from '@ecovita/shared';
import { useState } from 'react';
import { Autocompletar, Boton, BotonIcono, Icono, toast } from '@/kit';
import { APOYO } from '../../clases';
import { Bloque } from '../../historia/Bloque';
import { LISTA } from '../clases';
import { FilaHallazgo } from '../FilaHallazgo';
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
const Cie = ({ codigo, nombre }: { codigo: string; nombre: string }) => <>{codigo && <b className="font-semibold tabular-nums">{codigo}</b>} {nombre}</>;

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
      <Bloque titulo="Hallazgos detectados en la evaluación" icono="sparkles">
        {f.ro ? <ResumenAuto f={f} /> : f.auto.length ? <ul className={LISTA}>{f.auto.map((h) => <FilaAuto key={h.clave} f={f} h={h} conSeccion />)}</ul>
          : <p className={APOYO}><Icono n="circle-check" /> Con los datos registrados no se detectan hallazgos fuera de rango. Los que agregue el médico en cada sección aparecen en «Conclusión».</p>}
      </Bloque>
      <Bloque titulo="Diagnósticos (CIE-10)" icono="stethoscope">
        {sug.length + dx.length > 0 ? <ul className={LISTA}>
          {sug.map((s) => (
            <FilaHallazgo key={s.codigo} tono="aviso" insignia="Sin verificar" nota={`Por: ${s.por.join(' · ')}`} acciones={!f.ro && <>
              <Boton variante="soft" tamano="sm" icono="check" onClick={() => confirmar(s.codigo, s.nombre)}>Confirmar</Boton>
              <Boton variante="ghost" tamano="sm" icono="x" onClick={() => decidir(f, `dx:${s.codigo}`, 'descartado')}>Descartar</Boton></>}><Cie {...s} /></FilaHallazgo>))}
          {dx.map((d, i) => (
            <FilaHallazgo key={`${d.codigo}${i}`} tono="ok" icono="check" insignia={d.origen === 'auto' ? 'Confirmado' : 'Del médico'}
              acciones={!f.ro && <BotonIcono icono="x" etiqueta="Quitar diagnóstico" onClick={() => { poner(dx.filter((_, j) => j !== i)); if (d.codigo) decidir(f, `dx:${d.codigo}`, null); }} />}><Cie {...d} /></FilaHallazgo>))}
        </ul> : <p className={APOYO}>{f.ro ? 'Sin diagnósticos registrados.' : 'Sin diagnósticos registrados. Búscalos por código o nombre.'}</p>}
        {descartados.length > 0 && <div className="flex min-w-0 flex-wrap items-center gap-2 text-sm text-muted-foreground">Descartados: {descartados.map((s) => (
          <Boton key={s.codigo} variante="ghost" tamano="sm" icono="undo-2" disabled={f.ro} title={s.nombre} aria-label={`Volver a sugerir ${s.codigo} ${s.nombre}`} onClick={() => decidir(f, `dx:${s.codigo}`, null)}>{s.codigo}</Boton>))}</div>}
        {!f.ro && <div className="mt-2 grid min-w-0 gap-2">
          <label htmlFor="evCie" className="text-sm font-medium">Agregar diagnóstico</label>
          <div className="relative min-w-0">
            <Autocompletar<{ codigo: string; nombre: string }> id="evCie" placeholder="Código o nombre (p. ej. I10, hipertensión, miopía)…" buscar={buscarCie10}
              pintar={(x) => <span className="text-sm"><Cie {...x} /></span>}
              elegir={(x) => agregar({ codigo: x.codigo, nombre: x.nombre, origen: 'medico' })}
              vacio={(q) => <Boton variante="ghost" tamano="sm" icono="plus" onClick={() => agregar({ codigo: '', nombre: q.trim().slice(0, 200), origen: 'medico' })}>Agregar «{q.trim()}» sin código</Boton>} />
          </div>
        </div>}
      </Bloque>
      <Post f={f} vigentes={vig} />
    </Seccion>
  );
}
