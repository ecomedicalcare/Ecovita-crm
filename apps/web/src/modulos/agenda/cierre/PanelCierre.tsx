import { useState } from 'react';
import type { OpcionesAgenda } from '@ecovita/shared';
import { Boton, Icono, Interruptor, Panel, Vacio, abrirMenu } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { CLAVE_METODOS, cierre, claveCierre, metodosPago, type FiltroCierre, type PeriodoCierre } from '../api';
import { imprimirCierre } from '../imprimir';
import { dinero } from '../util';
import { Cobros, Metodos, Serie } from './Resumen';

/**
 * Cierre de caja (agenda-cierre.php): lo cobrado en el día, la semana, el mes, el año o un rango, por método de pago y
 * banco, con los cobros para elegir cuáles entran (la selección no se guarda) y el recibo para la impresora térmica o
 * en carta. Antes era una página aparte del CRM; ahora es un panel de la Agenda. Solo es un reporte.
 */
const PERIODOS = [{ valor: 'dia', etiqueta: 'Del día' }, { valor: 'semana', etiqueta: 'De la semana' }, { valor: 'mes', etiqueta: 'Del mes' }, { valor: 'anio', etiqueta: 'Del año' }, { valor: 'rango', etiqueta: 'De un rango de fechas' }];
interface Props { abierto: boolean; op: OpcionesAgenda; onCerrar: () => void }

export function PanelCierre({ abierto, op, onCerrar }: Props) {
  const [f, setF] = useState<FiltroCierre>(() => ({ p: 'dia', f: op.hoy, desde: op.hoy, hasta: op.hoy, metodo: 0, medico: 0, nombres: true, excluir: [] }));
  const [montos, setMontos] = useState(true);
  const poner = (c: Partial<FiltroCierre>) => setF((a) => ({ ...a, excluir: [], ...c }));
  const clave = claveCierre(f);
  const { datos, error, cargando } = useConsulta(clave, () => cierre(clave), { activa: abierto, mantener: true });
  const mp = useConsulta(CLAVE_METODOS, metodosPago, { activa: abierto, frescoMs: 60_000 });
  const alternar = (id: number) => setF((a) => ({ ...a, excluir: a.excluir.includes(id) ? a.excluir.filter((x) => x !== id) : [...a.excluir, id] }));
  const imprimir = (b: HTMLElement) => datos && abrirMenu(b, [
    { ico: 'receipt', txt: 'Ticket (impresora térmica)', fn: () => imprimirCierre(datos, { carta: false, montos, detalle: f.p !== 'anio' }) },
    { ico: 'file-text', txt: 'Carta', fn: () => imprimirCierre(datos, { carta: true, montos, detalle: true }) },
  ]);

  return (
    <Panel abierto={abierto} onCerrar={onCerrar} antetitulo="Agenda" iconoAntetitulo="receipt" nombre="Cierre de caja" ancho
      meta={<span>{datos ? `${datos.etiqueta}${datos.filtros.length ? ` · ${datos.filtros.join(' · ')}` : ''}` : 'Lo cobrado en el período'}</span>}
      pie={<>
        <Interruptor etiqueta="Montos de cada cobro" checked={montos} onChange={(e) => setMontos(e.target.checked)} />
        <Boton variante="primary" icono="printer" disabled={!datos} onClick={(e) => imprimir(e.currentTarget)}>Imprimir cierre</Boton>
      </>}>
      <div className="ag-cie">
        <div className="ag-cie__filtros">
          <select className="ck-select" aria-label="Período" value={f.p} onChange={(e) => poner({ p: e.target.value as PeriodoCierre })}>
            {PERIODOS.map((x) => <option key={x.valor} value={x.valor}>{x.etiqueta}</option>)}
          </select>
          {f.p === 'rango' ? (<>
            <input type="date" className="ck-input" aria-label="Desde" value={f.desde} max={op.hoy} onChange={(e) => poner({ desde: e.target.value })} />
            <input type="date" className="ck-input" aria-label="Hasta" value={f.hasta} max={op.hoy} onChange={(e) => poner({ hasta: e.target.value })} />
          </>) : <input type="date" className="ck-input" aria-label="Fecha" value={f.f} onChange={(e) => e.target.value && poner({ f: e.target.value })} />}
          <select className="ck-select" aria-label="Método de pago" value={f.metodo} onChange={(e) => poner({ metodo: Number(e.target.value) })}>
            <option value={0}>Todos los métodos</option>{mp.datos?.tipos.map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}<option value={-1}>Sin método</option>
          </select>
          <select className="ck-select" aria-label="Médico" value={f.medico} onChange={(e) => poner({ medico: Number(e.target.value) })}>
            <option value={0}>Todos los médicos</option>{op.medicos.map((m) => <option key={m.id} value={m.id}>{m.titulo} {m.nombre} {m.apellido}</option>)}
          </select>
          <Interruptor etiqueta="Nombres de pacientes" checked={f.nombres} onChange={(e) => poner({ nombres: e.target.checked })} />
        </div>
        {error && !datos ? <p className="hc-err" role="alert">{error}</p> : !datos ? <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div> : (
          <div className={cargando ? 'is-cargando' : ''}>
            <div className="ag-cie__total">
              <span><small>{datos.titulo.toLowerCase().replace(/^./, (x) => x.toUpperCase())}</small><b>{dinero(datos.total)}</b></span>
              <span><small>Cobros</small><b>{datos.n}{datos.n !== datos.nTodos ? <em> de {datos.nTodos}</em> : null}</b></span>
              <span><small>Pacientes</small><b>{datos.pacientes}</b></span>
              {datos.mejor && datos.serie.length > 1 && <span><small>Mejor {datos.porMes ? 'mes' : 'día'}</small><b>{dinero(datos.mejor.total)}</b></span>}
            </div>
            {!datos.nTodos ? <Vacio icono="receipt" titulo="Sin cobros en este período" detalle="Aquí sale lo cobrado (o completado) en las fechas elegidas." /> : (<>
              <Metodos d={datos} />
              {datos.serie.length > 1 && <Serie d={datos} />}
              <Cobros d={datos} fuera={f.excluir} alternar={alternar} todos={() => poner({})} />
            </>)}
            <p className="ck-hint"><Icono n="info" /> Cuenta lo cobrado o completado (no cancelado) con la fecha del cobro. No es un comprobante fiscal.</p>
          </div>
        )}
      </div>
    </Panel>
  );
}
