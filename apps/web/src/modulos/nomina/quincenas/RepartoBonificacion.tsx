import type { DetalleBonificacion } from '@ecovita/shared';
import { Apilado, Celda, money, nf, Tabla } from '@/kit';
import { APOYO, TITULO } from '../clases';

/**
 * Reparto de la bonificación (nom-7, D5–D6): la utilidad del año (de Contabilidad o escrita con nota), el 10 %, lo que
 * recibe cada uno según su salario y sus días, y su tope de 45 o 60 días. Lo que sobra del tope no se reparte.
 */
const COLS = 'minmax(13rem, 1.6fr) minmax(8rem, .9fr) minmax(5rem, .5fr) minmax(8rem, .9fr) minmax(8rem, .9fr) minmax(8rem, .9fr)';

export function RepartoBonificacion({ anio, b }: { anio: number; b: DetalleBonificacion }) {
  return (
    <>
      <Apilado clase="px-4 pb-4 pt-6">
        <h3 className={TITULO}>Reparto de la bonificación {anio}</h3>
        <dl className="m-0 grid grid-cols-1 gap-4 xs:grid-cols-2 sm:grid-cols-4">
          {[['Utilidad neta', b.utilidad], [`${nf(b.pct)} % a repartir`, b.fondo], ['Repartido', b.repartido], ['Sin repartir (topes)', b.sobrante]].map(([k, v]) => (
            <div key={k} className="flex min-w-0 flex-col gap-2"><dt className={TITULO}>{k}</dt><dd className="m-0 whitespace-nowrap text-base font-bold tabular-nums">{money(Number(v))}</dd></div>))}
        </dl>
        <p className={APOYO}>{b.fuente === 'manual' ? `Utilidad escrita a mano: ${b.nota ?? ''}${b.utilidadContable !== null ? ` (Contabilidad dice ${money(b.utilidadContable)}).` : ''}`
          : 'Utilidad tomada del estado de resultados de Contabilidad.'}</p>
      </Apilado>
      <Tabla etiqueta={`Reparto de la bonificación ${anio}`} acciones={false} cols={COLS} cabeceras={['Empleado', { texto: 'Salario', num: true }, { texto: 'Días', num: true },
        { texto: 'Su parte', num: true }, { texto: 'Tope', num: true }, { texto: 'Recibe', num: true }]}>
        {b.filas.map((f) => (
          <div key={f.empleadoId} role="row" className="ck-fila">
            <div className="ck-fila__main ck-fila__t" role="cell"><b>{f.nombre}</b>
              <small>{nf(f.anios)} año(s) de servicio · tope de {nf(f.topeDias)} días</small></div>
            <Celda etiqueta="Salario" num><span>{money(f.salario)}</span></Celda>
            <Celda etiqueta="Días" num><span>{nf(f.dias)}</span></Celda>
            <Celda etiqueta="Su parte" num><span>{money(f.parte)}</span></Celda>
            <Celda etiqueta="Tope" num><span>{money(f.tope)}</span></Celda>
            <Celda etiqueta="Recibe" num><b>{money(f.monto)}</b></Celda>
          </div>))}
      </Tabla>
    </>
  );
}
