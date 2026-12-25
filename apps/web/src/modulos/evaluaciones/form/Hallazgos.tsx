import { useState } from 'react';
import { ESPECIALIDADES_REF, SEVERIDADES_EVAL, type SeveridadEval } from '@ecovita/shared';
import { Alternar, Boton, BotonIcono, Campo, CampoArea, Modal, Rotulo, toast } from '@/kit';
import { Bloque } from '../historia/Bloque';
import { FilaAuto, IrASeccion, SEV } from './Auto';
import { AREA, LISTA } from './clases';
import { FilaHallazgo } from './FilaHallazgo';
import { TITULO_SEC } from './navegar';
import type { Fe } from './useFormEval';

/**
 * Hallazgos y referidos de una sección (evaluacion-2a bis, «Agregar hallazgo» y «Agregar referido» del flujo de Carlos):
 * los automáticos del motor, los del médico con su severidad y un modal para escribir uno nuevo o referir a un especialista.
 */

export function Hallazgos({ f, sec }: { f: Fe; sec: string }) {
  const [modal, setModal] = useState<'hallazgo' | 'referido' | null>(null);
  const hs = f.ex.hallazgos.map((h, i) => [h, i] as const).filter(([h]) => h.seccion === sec);
  const rs = f.ex.referidos.map((r, i) => [r, i] as const).filter(([r]) => r.seccion === sec);
  const auto = f.auto.filter((h) => h.seccion === sec);
  if (f.ro && !hs.length && !rs.length && !auto.length) return null;
  return (
    <div className="grid min-w-0 grid-cols-1 gap-2 border-t border-border pt-4">
      {auto.length > 0 && <ul className={LISTA}>{auto.map((h) => <FilaAuto key={h.clave} f={f} h={h} />)}</ul>}
      {(hs.length > 0 || rs.length > 0) && <ul className={LISTA}>
        {hs.map(([h, i]) => <FilaHallazgo key={`h${i}`} tono={SEV[h.severidad][1]} insignia={SEV[h.severidad][0]}
          acciones={!f.ro && <BotonIcono icono="x" etiqueta="Quitar hallazgo" onClick={() => f.ponerEx('hallazgos', f.ex.hallazgos.filter((_, j) => j !== i))} />}>{h.texto}</FilaHallazgo>)}
        {rs.map(([r, i]) => <FilaHallazgo key={`r${i}`} tono="info" icono="send" insignia="Referido" nota={r.motivo || undefined}
          acciones={!f.ro && <BotonIcono icono="x" etiqueta="Quitar referido" onClick={() => f.ponerEx('referidos', f.ex.referidos.filter((_, j) => j !== i))} />}>{r.especialidad}</FilaHallazgo>)}
      </ul>}
      {!f.ro && <div className="flex flex-wrap items-center gap-2">
        <Boton variante="ghost" tamano="sm" icono="file-search" onClick={() => setModal('hallazgo')}>Agregar hallazgo</Boton>
        <Boton variante="ghost" tamano="sm" icono="send" onClick={() => setModal('referido')}>Referir a especialista</Boton>
      </div>}
      <ModalHallazgo f={f} sec={sec} que={modal} cerrar={() => setModal(null)} />
    </div>
  );
}

function ModalHallazgo({ f, sec, que, cerrar }: { f: Fe; sec: string; que: 'hallazgo' | 'referido' | null; cerrar: () => void }) {
  const [texto, setTexto] = useState(''), [sev, setSev] = useState<SeveridadEval>('leve'), [esp, setEsp] = useState('');
  const ref = que === 'referido';
  const limpiar = () => { setTexto(''); setSev('leve'); setEsp(''); cerrar(); };
  const [error, setError] = useState(false);
  const falta = ref ? !esp.trim() : !texto.trim();
  const cerrarTodo = () => { setError(false); limpiar(); };
  const guardar = () => {
    if (falta) { setError(true); return; }
    if (ref) f.ponerEx('referidos', [...f.ex.referidos, { seccion: sec, especialidad: esp.trim(), motivo: texto.trim() }]);
    else f.ponerEx('hallazgos', [...f.ex.hallazgos, { seccion: sec, texto: texto.trim(), severidad: sev, origen: 'medico' }]);
    toast('ok', ref ? 'Referido agregado' : 'Hallazgo agregado'); cerrarTodo();
  };
  return (
    <Modal abierto={!!que} onCerrar={cerrarTodo} tamano="sm" icono={ref ? 'send' : 'file-search'} titulo={ref ? 'Referir a especialista' : 'Agregar hallazgo'} subtitulo={TITULO_SEC[sec]}
      onSubmit={(e) => { e.preventDefault(); guardar(); }}
      pie={<><Boton variante="ghost" onClick={cerrarTodo}>Cancelar</Boton><Boton variante="primary" icono="check" onClick={guardar}>Agregar</Boton></>}>
      <div className="flex min-w-0 flex-col gap-4">
        {ref && <><Campo etiqueta="Especialidad" obligatorio list="evRefEsps" maxLength={80} autoFocus placeholder="Ej. Cardiología" value={esp}
          error={error && falta ? 'Escribe la especialidad.' : undefined} onChange={(e) => setEsp(e.target.value)} />
          <datalist id="evRefEsps">{ESPECIALIDADES_REF.map((x) => <option key={x} value={x} />)}</datalist></>}
        <CampoArea etiqueta={ref ? 'Motivo del referimiento' : 'Hallazgo'} obligatorio={!ref} rows={3} maxLength={300} contador="cerca" claseEntrada={AREA} autoFocus={!ref} value={texto}
          error={!ref && error && falta ? 'Describe el hallazgo.' : undefined} onChange={(e) => setTexto(e.target.value)}
          placeholder={ref ? 'Ej. Evaluar cifras tensionales elevadas y riesgo cardiovascular.' : 'Ej. Soplo sistólico grado II/VI en foco mitral.'} />
        {!ref && <div className="grid justify-items-start gap-2"><Rotulo>Severidad</Rotulo>
          <Alternar etiqueta="Severidad" valor={sev} onCambiar={(x) => setSev(x as SeveridadEval)} opciones={SEVERIDADES_EVAL.map(([k, l]) => ({ valor: k, etiqueta: l }))} /></div>}
      </div>
    </Modal>
  );
}

/** Resumen de todos los hallazgos y referidos (en «Conclusión y declaración»); con un toque se va a su sección. */
export function ResumenHallazgos({ f }: { f: Fe }) {
  const { hallazgos: h, referidos: r } = f.ex;
  if (!h.length && !r.length) return null;
  return (
    <Bloque titulo="Hallazgos y referidos de esta evaluación" icono="list-checks">
      <ul className={LISTA}>
        {h.map((x, i) => <FilaHallazgo key={`h${i}`} tono={SEV[x.severidad][1]} insignia={SEV[x.severidad][0]} acciones={<IrASeccion sec={x.seccion} />}>{x.texto}</FilaHallazgo>)}
        {r.map((x, i) => <FilaHallazgo key={`r${i}`} tono="info" icono="send" insignia="Referido" nota={x.motivo || undefined} acciones={<IrASeccion sec={x.seccion} />}>{x.especialidad}</FilaHallazgo>)}
      </ul>
    </Bloque>
  );
}
