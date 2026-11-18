import { SEVERIDADES, TIPOS_ALERGIA, type AlergiaEval, type CirugiaEval } from '@ecovita/shared';
import { Boton, BotonIcono, Icono } from '@/kit';
import { Seccion } from '../Seccion';
import type { Fe } from '../useFormEval';

/**
 * Sección «Quirúrgicos y alergias» (nueva, evaluacion-2a bis): cada cirugía y cada alergia es una fila (procedimiento y
 * año · tipo, agente, reacción y severidad) con «Ninguna» para negar. El guardado sigue llenando las casillas de siempre
 * (ant_cirugias, ant_alergias_med) para el PDF y los reportes. Lo anotado antes como texto se muestra como referencia.
 */
const ANIO = new Date().getFullYear();

function Ninguna({ on, f, texto, cambiar }: { on: boolean; f: Fe; texto: string; cambiar: (x: boolean) => void }) {
  return <button type="button" className={`ev-chip${on ? ' is-on' : ''}`} style={{ ['--k' as string]: '#64748b' }} aria-pressed={on} disabled={f.ro} onClick={() => cambiar(!on)}>
    <Icono n="circle-slash" /> {texto}</button>;
}
const Antes = ({ f, c, n }: { f: Fe; c: string; n: number }) => (!n && f.si(c) && f.txt(`${c}_desc`) ? <p className="ev-help ev-help--sm"><Icono n="history" /> Anotado antes: <b>{f.txt(`${c}_desc`)}</b></p> : null);

export function Quirurgicos({ f }: { f: Fe }) {
  const q = f.ex.quirurgicos, a = f.ex.alergias;
  const cir = (l: CirugiaEval[]) => f.ponerEx('quirurgicos', { ninguno: false, lista: l });
  const ale = (l: AlergiaEval[]) => f.ponerEx('alergias', { ninguna: false, lista: l });
  const setCir = (i: number, x: Partial<CirugiaEval>) => cir(q.lista.map((c, j) => (j === i ? { ...c, ...x } : c)));
  const setAle = (i: number, x: Partial<AlergiaEval>) => ale(a.lista.map((c, j) => (j === i ? { ...c, ...x } : c)));
  return (
    <Seccion id="quirurgicos" f={f}>
      <div className="ev-sub"><h3 className="ev-sub__t"><Icono n="scissors" /> Antecedentes quirúrgicos</h3>
        {!q.lista.length && <Ninguna f={f} on={q.ninguno} texto="Sin cirugías" cambiar={(x) => f.ponerEx('quirurgicos', { ninguno: x, lista: [] })} />}</div>
      <Antes f={f} c="ant_cirugias" n={q.lista.length} />
      {q.lista.length > 0 && <div className="ev-filas">{q.lista.map((c, i) => (
        <div className="ev-fila ev-fila--cir" key={i}>
          <input className="ck-input" maxLength={160} placeholder="Procedimiento (ej. apendicectomía)" aria-label="Procedimiento" value={c.procedimiento} readOnly={f.ro}
            autoFocus={!c.procedimiento} onChange={(e) => setCir(i, { procedimiento: e.target.value })} />
          <input className="ck-input" type="number" inputMode="numeric" min={1930} max={ANIO} placeholder="Año" aria-label="Año" value={c.anio} readOnly={f.ro}
            onChange={(e) => setCir(i, { anio: e.target.value.slice(0, 4) })} />
          <input className="ck-input" maxLength={300} placeholder="Complicaciones o notas" aria-label="Notas" value={c.obs} readOnly={f.ro} onChange={(e) => setCir(i, { obs: e.target.value })} />
          {!f.ro && <BotonIcono icono="trash-2" etiqueta="Quitar cirugía" onClick={() => cir(q.lista.filter((_, j) => j !== i))} />}
        </div>))}</div>}
      {!f.ro && <Boton variante="soft" tamano="sm" icono="plus" onClick={() => cir([...q.lista, { procedimiento: '', anio: '', obs: '' }])}>Agregar cirugía</Boton>}

      <div className="ev-sub ev-sub--sep"><h3 className="ev-sub__t"><Icono n="shield-alert" /> Alergias</h3>
        {!a.lista.length && <Ninguna f={f} on={a.ninguna} texto="Niega alergias" cambiar={(x) => f.ponerEx('alergias', { ninguna: x, lista: [] })} />}</div>
      <Antes f={f} c="ant_alergias_med" n={a.lista.length} />
      {a.lista.length > 0 && <div className="ev-filas">{a.lista.map((c, i) => (
        <div className={`ev-fila ev-fila--ale${c.severidad ? ` is-${c.severidad}` : ''}`} key={i}>
          <select className="ck-select" aria-label="Tipo de alergia" value={c.tipo} disabled={f.ro} onChange={(e) => setAle(i, { tipo: e.target.value })}>
            {Object.entries(TIPOS_ALERGIA).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}</select>
          <input className="ck-input" maxLength={160} placeholder="Agente (ej. penicilina, maní, polen)" aria-label="Agente" value={c.agente} readOnly={f.ro}
            autoFocus={!c.agente} onChange={(e) => setAle(i, { agente: e.target.value })} />
          <input className="ck-input" maxLength={300} placeholder="Reacción (ej. urticaria, anafilaxia)" aria-label="Reacción" value={c.reaccion} readOnly={f.ro} onChange={(e) => setAle(i, { reaccion: e.target.value })} />
          <select className="ck-select" aria-label="Severidad" value={c.severidad} disabled={f.ro} onChange={(e) => setAle(i, { severidad: e.target.value })}>
            <option value="">Severidad…</option>{Object.entries(SEVERIDADES).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}</select>
          {!f.ro && <BotonIcono icono="trash-2" etiqueta="Quitar alergia" onClick={() => ale(a.lista.filter((_, j) => j !== i))} />}
        </div>))}</div>}
      {!f.ro && <Boton variante="soft" tamano="sm" icono="plus" onClick={() => ale([...a.lista, { tipo: 'medicamento', agente: '', reaccion: '', severidad: '' }])}>Agregar alergia</Boton>}
    </Seccion>
  );
}
