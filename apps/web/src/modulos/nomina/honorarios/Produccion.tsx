import { useMemo, useState } from 'react';
import { produccionHonorarios, quincenaAnterior, type DatosHonorarios } from '@ecovita/shared';
import { Boton, BotonIcono, Celda, Tabla, Vacio, money, nf, toast } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { Campo } from '../ficha/FormDatos';
import { APOYO, CAMPOS, TITULO } from '../clases';
import { Bloque } from '../ponche/Horarios';
import { DetalleProduccion } from './DetalleProduccion';
import { fechaCorta } from './ReglasTabla';
import { claveProduccion, exportarProduccion, produccion } from './api';

/**
 * Honorarios › Producción (hon-2b, A3): lo que se le debe a cada médico en el período, con las reglas y el acuerdo vigentes
 * el día de cada cobro. Lo del paciente cuenta el día que pagó; lo de la ARS, el día que la ARS pagó el lote (menos la glosa),
 * y no se liquida si le factura el médico a esa ARS. No guarda nada: la liquidación con retención y pago es hon-3.
 */
const COLS = 'minmax(12rem, 1.6fr) minmax(8rem, 1fr) minmax(8rem, 1fr) minmax(7rem, .8fr) minmax(8rem, 1fr) 6rem';

export function Produccion({ d }: { d: DatosHonorarios }) {
  const [per, setPer] = useState(() => quincenaAnterior(d.hoy));
  const [ver, setVer] = useState(0);
  const clave = claveProduccion(per.desde, per.hasta);
  const { datos: p, error } = useConsulta(clave, () => produccion(clave), { activa: !!per.desde && !!per.hasta });
  const r = useMemo(() => (p ? produccionHonorarios(p) : null), [p]);
  const exportar = (medico = 0) => void exportarProduccion(per.desde, per.hasta, medico).catch((e: Error) => toast('error', e.message));
  const sel = r?.medicos.find((m) => m.medico_id === ver);
  return (
    <div className="ck-apilado">
      <section className="ck-card flex min-w-0 flex-col gap-6 p-6 max-sm:p-4" aria-labelledby="prod-titulo">
        <div className="flex flex-col gap-2"><h2 id="prod-titulo" className={TITULO}>Período</h2>
          <p className={APOYO}>Lo que pagó el paciente cuenta el día que entró, sin ITBIS. Lo de la ARS cuenta el día que la ARS pagó, menos la glosa, y no se
          liquida si le factura el médico a esa ARS. Las reglas son las vigentes el día de cada cobro. El mínimo del mes y la retención entran al liquidar.</p></div>
        <div className={CAMPOS}>
          <Campo etiqueta="Desde"><input type="date" className="ck-input" value={per.desde} max={d.hoy} onChange={(e) => { setPer({ ...per, desde: e.target.value }); setVer(0); }} /></Campo>
          <Campo etiqueta="Hasta" ayuda="Hasta 3 meses por vez"><input type="date" className="ck-input" value={per.hasta} max={d.hoy}
            onChange={(e) => { setPer({ ...per, hasta: e.target.value }); setVer(0); }} /></Campo>
        </div>
      </section>
      {error && !p ? <Vacio error icono="triangle-alert" titulo="No se pudo calcular la producción" detalle={String(error)} />
        : !r ? <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>
        : <>
          <Bloque titulo={`Del ${fechaCorta(per.desde)} al ${fechaCorta(per.hasta)} · ${money(r.total.honorario)} en honorarios`} icono="hand-coins"
            accion={<Boton tamano="sm" icono="file-spreadsheet" onClick={() => exportar()} disabled={!r.medicos.length}>Exportar a Excel</Boton>}>
            {r.medicos.length ? <Tabla etiqueta="Producción por médico" cols={COLS}
              cabeceras={['Médico', { texto: 'Pagó el paciente', num: true }, { texto: 'Pagó la ARS', num: true }, { texto: 'Insumos', num: true }, { texto: 'Honorario', num: true }]}>
              {r.medicos.map((m) => <div key={m.medico_id} role="row" className="ck-fila">
                <div className="ck-fila__main ck-fila__t" role="cell"><b>{m.nombre}</b><small className="block text-muted-foreground">{nf(m.estudios)} estudios
                  {m.excluido ? ` · ${money(m.excluido)} de ARS que factura él` : ''}</small></div>
                <Celda etiqueta="Pagó el paciente" num><span className="tabular-nums">{money(m.paciente)}</span></Celda>
                <Celda etiqueta="Pagó la ARS" num><span className="tabular-nums">{money(m.ars)}</span></Celda>
                <Celda etiqueta="Insumos" num><span className="tabular-nums">{m.insumos ? `−${money(m.insumos)}` : '—'}</span></Celda>
                <Celda etiqueta="Honorario" num><b className="tabular-nums">{money(m.honorario)}</b></Celda>
                <div className="ck-fila__acts" role="cell"><BotonIcono icono={ver === m.medico_id ? 'chevron-up' : 'list'} etiqueta={`${ver === m.medico_id ? 'Ocultar' : 'Ver'} el detalle de ${m.nombre}`}
                  onClick={() => setVer(ver === m.medico_id ? 0 : m.medico_id)} /></div>
              </div>)}
            </Tabla> : <Vacio icono="calendar-search" titulo="Sin cobros en el período" detalle="Prueba con otras fechas." />}
          </Bloque>
          {sel && <DetalleProduccion m={sel} onExportar={() => exportar(sel.medico_id)} />}
        </>}
    </div>
  );
}
