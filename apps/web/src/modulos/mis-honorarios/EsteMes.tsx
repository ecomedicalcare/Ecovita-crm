import { useState } from 'react';
import { nombreMesLiq, type MiEstimado } from '@ecovita/shared';
import { Aviso } from '@/components/ecognia/Bloques';
import { Celda, Paginacion, Tabla, Vacio, money } from '@/kit';
import { Bloque } from '../nomina/ponche/Horarios';
import { fechaCorta } from '../nomina/honorarios/ReglasTabla';

/**
 * «Este mes (estimado)» (hon-4b, P7): lo cobrado del día 1 a hoy con las reglas y el acuerdo vigentes. Es un estimado: el
 * mínimo del mes, los ajustes y la retención se aplican al liquidar. De cada paciente, solo las iniciales.
 */
const COLS = 'minmax(6rem, .7fr) minmax(12rem, 1.8fr) minmax(8rem, 1fr) minmax(7rem, .8fr) minmax(7rem, .8fr)';
const POR_PAGINA = 25;

export function EsteMes({ d }: { d: MiEstimado }) {
  const [p, setP] = useState(1);
  const paginas = Math.max(1, Math.ceil(d.filas.length / POR_PAGINA));
  const pag = Math.min(p, paginas);
  const filas = d.filas.slice((pag - 1) * POR_PAGINA, pag * POR_PAGINA);
  return (
    <div className="ck-apilado">
      <Aviso tono="info" titulo="Es un estimado">Cuenta lo cobrado del {fechaCorta(d.desde)} al {fechaCorta(d.hasta)}. El mínimo del mes, los ajustes y la retención se aplican al liquidar.</Aviso>
      <Bloque titulo={`${nombreMesLiq(d.mes)} · ${money(d.total.honorario)} estimado`} icono="calendar-days">
        {d.filas.length ? <Tabla etiqueta={`Lo estimado de ${nombreMesLiq(d.mes)}`} cols={COLS} acciones={false}
          cabeceras={['Fecha', 'Estudio', 'Pagó', { texto: 'Base', num: true }, { texto: 'Honorario', num: true }]}
          paginacion={d.filas.length > POR_PAGINA && <Paginacion pagina={pag} paginas={paginas} total={d.filas.length} desde={(pag - 1) * POR_PAGINA + 1}
            hasta={Math.min(pag * POR_PAGINA, d.filas.length)} onIr={setP} />}>
          {filas.map((x) => <div key={x.id} role="row" className="ck-fila">
            <Celda etiqueta="Fecha"><span className="tabular-nums">{fechaCorta(x.fecha)}</span></Celda>
            <div className="ck-fila__main ck-fila__t" role="cell"><b>{x.servicio}</b>
              {(x.paciente !== '—' || x.base < 0) && <small className="block text-muted-foreground">{[x.paciente !== '—' && `Paciente ${x.paciente}`, x.base < 0 && 'Anulación'].filter(Boolean).join(' · ')}</small>}</div>
            <Celda etiqueta="Pagó">{x.origen === 'ars' ? x.ars ?? 'ARS' : 'Paciente'}</Celda>
            <Celda etiqueta="Base" num><span className="tabular-nums">{money(x.base)}</span></Celda>
            <Celda etiqueta="Honorario" num>{x.excluida ? <span className="text-muted-foreground">{x.excluida}</span>
              : <b className="tabular-nums">{money(x.honorario)}</b>}</Celda>
          </div>)}
        </Tabla> : <Vacio icono="calendar-x" titulo="Todavía no hay cobros este mes" detalle="Aquí aparece cada estudio suyo en cuanto se cobra." />}
      </Bloque>
    </div>
  );
}
