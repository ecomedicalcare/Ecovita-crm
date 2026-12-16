import type { DetalleLiqHonorario } from '@ecovita/shared';
import { Celda, Tabla, Vacio, money } from '@/kit';
import { Bloque } from '../ponche/Horarios';
import { fechaCorta } from './ReglasTabla';

/** Las partes congeladas de una liquidación (hon-3a, L2): primero las del mes y después los ajustes de meses anteriores. */
const COLS = 'minmax(6rem, .7fr) minmax(12rem, 1.6fr) minmax(8rem, 1fr) minmax(7rem, .8fr) minmax(7rem, .8fr) minmax(11rem, 1.3fr) minmax(7rem, .8fr)';

export function PartesLiq({ l }: { l: DetalleLiqHonorario }) {
  return (
    <Bloque titulo={`Partes · ${l.partes.length}`} icono="list">
      {l.partes.length ? <Tabla etiqueta={`Partes de ${l.numero}`} cols={COLS} acciones={false}
        cabeceras={['Fecha', 'Servicio', 'Pagó', { texto: 'Base', num: true }, { texto: 'Insumos', num: true }, 'Regla', { texto: 'Honorario', num: true }]}>
        {l.partes.map((p) => <div key={p.id} role="row" className="ck-fila">
          <Celda etiqueta="Fecha"><span className="tabular-nums">{fechaCorta(p.fecha)}</span></Celda>
          <div className="ck-fila__main ck-fila__t" role="cell"><b>{p.servicio}</b>
            {(p.ajuste || p.base < 0) && <small className="block text-muted-foreground">{p.ajuste ? 'Ajuste de un mes anterior' : 'Anulación'}</small>}</div>
          <Celda etiqueta="Pagó">{p.origen === 'ars' ? p.ars ?? 'ARS' : 'Paciente'}</Celda>
          <Celda etiqueta="Base" num><span className="tabular-nums">{money(p.base)}</span></Celda>
          <Celda etiqueta="Insumos" num><span className="tabular-nums">{p.insumos ? `−${money(p.insumos)}` : '—'}</span></Celda>
          <Celda etiqueta="Regla"><span className={p.excluida ? 'text-muted-foreground' : undefined}>{p.motivo}</span></Celda>
          <Celda etiqueta="Honorario" num><b className="tabular-nums">{money(p.honorario)}</b></Celda>
        </div>)}
      </Tabla> : <Vacio icono="list" titulo="Sin partes" detalle="Solo lleva el mínimo o los ajustes." />}
    </Bloque>
  );
}
