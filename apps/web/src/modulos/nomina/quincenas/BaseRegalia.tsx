import { useEffect, useState } from 'react';
import type { FilaRegalia, FuenteMes } from '@ecovita/shared';
import { Boton, BotonIcono, CampoControl, Celda, Modal, Tabla, confirmar, money } from '@/kit';
import { ajusteRegalia, quitarAjusteRegalia } from '../api';
import { cn } from '@/lib/utils';
import { APOYO, CAMPOS, TITULO } from '../clases';
import { hacer } from '../novedades/comun';

/**
 * Base de la regalía por empleado (nom-7, D1 y D3): lo devengado en el año, ÷ 12, el tope y lo que se paga. Cada fila
 * abre los 12 meses con su origen (de las quincenas o estimado con el salario) y, mientras la corrida no esté aprobada,
 * «Corregir base» con una nota.
 */
const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const FUENTE: Record<FuenteMes, string> = { nomina: 'De las quincenas', estimado: 'Estimado con el salario', mixto: 'Quincenas y estimado', fuera: 'No trabajó' };
const COLS = 'minmax(13rem, 1.6fr) minmax(8rem, .9fr) minmax(7rem, .8fr) minmax(7rem, .8fr) minmax(8rem, .9fr) 5.5rem';

export function BaseRegalia({ anio, filas, editar }: { anio: number; filas: FilaRegalia[]; editar: boolean }) {
  const [ver, setVer] = useState<FilaRegalia | null>(null);
  return (
    <>
      <h3 className={cn(TITULO, 'm-0 px-4 pb-2 pt-6')}>Base de la regalía {anio}</h3>
      <Tabla etiqueta={`Base de la regalía ${anio}`} cols={COLS} cabeceras={['Empleado', { texto: 'Base del año', num: true }, { texto: '÷ 12', num: true },
        { texto: 'Tope', num: true }, { texto: 'A pagar', num: true }]}>
        {filas.map((f) => (
          <div key={f.empleadoId} role="row" className="ck-fila">
            <div className="ck-fila__main ck-fila__t" role="cell"><button type="button" className="ck-link text-left font-semibold" onClick={() => setVer(f)}>{f.nombre}</button>
              <small>{f.ajustada ? 'Base corregida a mano' : `${f.meses.filter((m) => m.fuente === 'estimado' || m.fuente === 'mixto').length} mes(es) estimado(s)`}</small></div>
            <Celda etiqueta="Base del año" num><span>{money(f.base)}</span></Celda>
            <Celda etiqueta="÷ 12" num><span>{money(f.doceavo)}</span></Celda>
            <Celda etiqueta="Tope" num><span>{f.tope === null ? 'Sin tope' : money(f.tope)}</span></Celda>
            <Celda etiqueta="A pagar" num><b>{money(f.monto)}</b></Celda>
            <div className="ck-fila__acts" role="cell"><BotonIcono icono="calendar-range" etiqueta={`Ver la base de ${f.nombre} mes por mes`} onClick={() => setVer(f)} /></div>
          </div>))}
      </Tabla>
      <ModalBase anio={anio} fila={ver} editar={editar} onCerrar={() => setVer(null)} />
    </>
  );
}

function ModalBase({ anio, fila, editar, onCerrar }: { anio: number; fila: FilaRegalia | null; editar: boolean; onCerrar: () => void }) {
  const [f, setF] = useState({ base: '', nota: '' });
  const [err, setErr] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => { if (fila) { setF({ base: fila.ajuste ? String(fila.ajuste.base) : '', nota: '' }); setErr(null); } }, [fila]);
  if (!fila) return <Modal abierto={false} onCerrar={onCerrar} titulo="">{null}</Modal>;
  const guardar = async () => {
    if (f.base === '' || !(Number(f.base) >= 0)) { setErr('Escribe la base del año.'); return; }
    if (f.nota.trim().length < 10) { setErr('Explica de dónde sale la base (mínimo 10 letras).'); return; }
    setOcupado(true);
    const ok = await hacer(() => ajusteRegalia({ anio, empleado: fila.empleadoId, base: Number(f.base), nota: f.nota.trim() }));
    setOcupado(false);
    if (ok) onCerrar();
  };
  const quitar = async () => {
    const r = await confirmar({ title: `¿Volver a la base calculada de ${fila.nombre}?`, icon: 'question', confirmButtonText: 'Volver a la calculada',
      text: `Se usa de nuevo ${money(fila.baseCalculada)}. Luego recalcula la regalía.` });
    if (r.isConfirmed && await hacer(() => quitarAjusteRegalia(anio, fila.empleadoId))) onCerrar();
  };
  return (
    <Modal abierto onCerrar={onCerrar} icono="calendar-range" titulo={`Regalía ${anio} · ${fila.nombre}`}
      subtitulo={`Base ${money(fila.base)} ÷ 12 = ${money(fila.doceavo)}${fila.topado ? ` · tope ${money(fila.tope!)}` : ''}`}
      pie={editar ? <><Boton onClick={onCerrar}>Cerrar</Boton><Boton variante="primary" icono="save" ocupado={ocupado} onClick={() => void guardar()}>Corregir base</Boton></>
        : <Boton onClick={onCerrar}>Cerrar</Boton>}>
      <div className="ck-apilado">
        <ul className="m-0 grid list-none grid-cols-1 gap-x-6 p-0 sm:grid-cols-2" aria-label="Lo devengado mes por mes">
          {fila.meses.map((m) => (
            <li key={m.mes} className="flex min-w-0 items-baseline justify-between gap-2 border-b border-border py-2">
              <span className="flex min-w-0 flex-col"><b className="text-sm">{MESES[m.mes - 1]}</b><small className="text-xs text-muted-foreground">{FUENTE[m.fuente]}</small></span>
              <span className="whitespace-nowrap text-sm tabular-nums">{money(m.monto)}</span>
            </li>))}
        </ul>
        <p className={APOYO}>Calculada: {money(fila.baseCalculada)}. Entran el salario, las ausencias pagadas y los conceptos marcados «entra en regalía»; no entran las horas extra ni la bonificación (CT art. 219).
          {fila.ajuste && ` Corregida a ${money(fila.ajuste.base)} por ${fila.ajuste.por || 'alguien'} (${fila.ajuste.en}): ${fila.ajuste.nota}`}</p>
        {editar && (
          <form className="ck-apilado" noValidate onSubmit={(x) => { x.preventDefault(); void guardar(); }}>
            <div className={CAMPOS}>
              <CampoControl etiqueta="Base del año corregida *">
                <input className="ck-input tabular-nums" type="number" min={0} step="0.01" inputMode="decimal" value={f.base}
                  aria-invalid={(!!err && f.base === '') || undefined} onChange={(x) => { setF({ ...f, base: x.target.value }); setErr(null); }} />
              </CampoControl>
              <CampoControl etiqueta="Nota *" ancho>
                <input className="ck-input" maxLength={500} placeholder="Lo cobrado de enero a mayo según la nómina anterior…" value={f.nota}
                  aria-invalid={(!!err && f.nota.trim().length < 10) || undefined} onChange={(x) => { setF({ ...f, nota: x.target.value }); setErr(null); }} />
              </CampoControl>
            </div>
            {fila.ajuste && <Boton variante="ghost" icono="rotate-ccw" className="self-start" onClick={() => void quitar()}>Volver a la base calculada</Boton>}
            {err && <p className="ck-tag ck-tag--danger m-0 self-start" role="alert">{err}</p>}
          </form>)}
      </div>
    </Modal>
  );
}
