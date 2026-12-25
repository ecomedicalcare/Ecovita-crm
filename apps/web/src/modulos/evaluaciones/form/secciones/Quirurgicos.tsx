import { useState } from 'react';
import { SEVERIDADES, TIPOS_ALERGIA, type AlergiaEval, type CirugiaEval } from '@ecovita/shared';
import { Boton, Campo, CampoNumero, Icono, Seleccion } from '@/kit';
import { Chip } from '@/components/ecognia/Chips';
import { APOYO } from '../../clases';
import { Bloque } from '../../historia/Bloque';
import { FICHA, LEER, LEER_LISTA, REJA2, REJA3 } from '../clases';
import { Seccion } from '../Seccion';
import type { Fe } from '../useFormEval';

/**
 * Sección «Quirúrgicos y alergias» (nueva, evaluacion-2a bis): cada cirugía y cada alergia es una fila (procedimiento y
 * año · tipo, agente, reacción y severidad) con «Ninguna» para negar. El guardado sigue llenando las casillas de siempre
 * (ant_cirugias, ant_alergias_med) para el PDF y los reportes. Lo anotado antes como texto se muestra como referencia.
 */
const ANIO = new Date().getFullYear();

const Ninguna = ({ on, f, texto, cambiar }: { on: boolean; f: Fe; texto: string; cambiar: (x: boolean) => void }) =>
  <Chip icono="circle-slash" className={`${LEER} pointer-coarse:h-12`} seleccionado={on} disabled={f.ro} onClick={() => cambiar(!on)}>{texto}</Chip>;
/** Lo anotado como texto antes de que existieran las filas. */
const Antes = ({ f, c, n }: { f: Fe; c: string; n: number }) => (!n && f.si(c) && f.txt(`${c}_desc`) ? <p className={APOYO}><Icono n="history" /><span>Anotado antes: <b className="font-semibold text-foreground">{f.txt(`${c}_desc`)}</b></span></p> : null);
const Quitar = ({ texto, quitar }: { texto: string; quitar: () => void }) => <Boton variante="danger-ghost" tamano="sm" icono="trash-2" className="justify-self-start" onClick={quitar}>{texto}</Boton>;
const COLUMNA = 'grid min-w-0 grid-cols-1 gap-4';

export function Quirurgicos({ f }: { f: Fe }) {
  const q = f.ex.quirurgicos, a = f.ex.alergias, [nuevo, setNuevo] = useState('');
  const cir = (l: CirugiaEval[]) => f.ponerEx('quirurgicos', { ninguno: false, lista: l });
  const ale = (l: AlergiaEval[]) => f.ponerEx('alergias', { ninguna: false, lista: l });
  const setCir = (i: number, x: Partial<CirugiaEval>) => cir(q.lista.map((c, j) => (j === i ? { ...c, ...x } : c)));
  const setAle = (i: number, x: Partial<AlergiaEval>) => ale(a.lista.map((c, j) => (j === i ? { ...c, ...x } : c)));
  return (
    <Seccion id="quirurgicos" f={f}>
      <Bloque titulo="Antecedentes quirúrgicos" icono="scissors" extra={!q.lista.length && <Ninguna f={f} on={q.ninguno} texto="Sin cirugías" cambiar={(x) => f.ponerEx('quirurgicos', { ninguno: x, lista: [] })} />}>
        <div className={COLUMNA}>
          <Antes f={f} c="ant_cirugias" n={q.lista.length} />
          {q.lista.map((c, i) => (
            <div className={FICHA} key={i} role="group" aria-label={`Cirugía ${i + 1}`}>
              <div className={REJA3}>
                <Campo etiqueta="Procedimiento" maxLength={160} placeholder={f.ro ? undefined : 'Ej. apendicectomía'} value={c.procedimiento} readOnly={f.ro}
                  error={f.errorDe(`cirugia.${i}`)} autoFocus={nuevo === `c${i}`} onChange={(e) => setCir(i, { procedimiento: e.target.value })} />
                <CampoNumero etiqueta="Año" min={1930} max={ANIO} valor={c.anio} readOnly={f.ro} onCambiar={(v) => setCir(i, { anio: v.slice(0, 4) })} />
                <Campo etiqueta="Complicaciones o notas" maxLength={300} value={c.obs} readOnly={f.ro} onChange={(e) => setCir(i, { obs: e.target.value })} />
              </div>
              {!f.ro && <Quitar texto="Quitar cirugía" quitar={() => cir(q.lista.filter((_, j) => j !== i))} />}
            </div>))}
          {!f.ro && <div><Boton variante="soft" tamano="sm" icono="plus" onClick={() => { setNuevo(`c${q.lista.length}`); cir([...q.lista, { procedimiento: '', anio: '', obs: '' }]); }}>Agregar cirugía</Boton></div>}
        </div>
      </Bloque>
      <Bloque titulo="Alergias" icono="shield-alert" extra={!a.lista.length && <Ninguna f={f} on={a.ninguna} texto="Niega alergias" cambiar={(x) => f.ponerEx('alergias', { ninguna: x, lista: [] })} />}>
        <div className={COLUMNA}>
          <Antes f={f} c="ant_alergias_med" n={a.lista.length} />
          {a.lista.map((c, i) => (
            <div className={FICHA} key={i} role="group" aria-label={`Alergia ${i + 1}`}>
              <div className={REJA2}>
                <Campo etiqueta="Agente" maxLength={160} placeholder={f.ro ? undefined : 'Ej. penicilina, maní, polen'} value={c.agente} readOnly={f.ro}
                  error={f.errorDe(`alergia.${i}`)} autoFocus={nuevo === `a${i}`} onChange={(e) => setAle(i, { agente: e.target.value })} />
                <Seleccion className={LEER_LISTA} etiqueta="Tipo de alergia" valor={c.tipo} deshabilitada={f.ro} onCambiar={(v) => setAle(i, { tipo: v })}
                  opciones={Object.entries(TIPOS_ALERGIA).map(([k, [l]]) => ({ valor: k, etiqueta: l }))} />
                <Campo etiqueta="Reacción" maxLength={300} placeholder={f.ro ? undefined : 'Ej. urticaria, anafilaxia'} value={c.reaccion} readOnly={f.ro} onChange={(e) => setAle(i, { reaccion: e.target.value })} />
                <Seleccion className={LEER_LISTA} etiqueta="Severidad" valor={c.severidad} deshabilitada={f.ro} onCambiar={(v) => setAle(i, { severidad: v })}
                  opciones={[{ valor: '', etiqueta: 'Sin dato' }, ...Object.entries(SEVERIDADES).map(([k, [l]]) => ({ valor: k, etiqueta: l }))]} />
              </div>
              {!f.ro && <Quitar texto="Quitar alergia" quitar={() => ale(a.lista.filter((_, j) => j !== i))} />}
            </div>))}
          {!f.ro && <div><Boton variante="soft" tamano="sm" icono="plus" onClick={() => { setNuevo(`a${a.lista.length}`); ale([...a.lista, { tipo: 'medicamento', agente: '', reaccion: '', severidad: '' }]); }}>Agregar alergia</Boton></div>}
        </div>
      </Bloque>
    </Seccion>
  );
}
