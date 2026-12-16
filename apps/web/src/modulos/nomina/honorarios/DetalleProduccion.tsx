import type { ProduccionMedico } from '@ecovita/shared';
import { Boton, Celda, Tabla, money } from '@/kit';
import { Bloque } from '../ponche/Horarios';
import { fechaCorta } from './ReglasTabla';

/** El detalle de un médico en Producción (hon-2b): cada parte cobrada, quién la pagó, los insumos y la regla que se aplicó. */
const COLS = 'minmax(6rem, .7fr) minmax(12rem, 1.6fr) minmax(8rem, 1fr) minmax(7rem, .8fr) minmax(7rem, .8fr) minmax(11rem, 1.3fr) minmax(7rem, .8fr)';

export function DetalleProduccion({ m, onExportar }: { m: ProduccionMedico; onExportar: () => void }) {
  return (
    <Bloque titulo={`${m.nombre} · ${money(m.honorario)}`} icono="list"
      accion={<Boton tamano="sm" icono="file-spreadsheet" onClick={onExportar}>Exportar su detalle</Boton>}>
      <Tabla etiqueta={`Detalle de ${m.nombre}`} cols={COLS} acciones={false}
        cabeceras={['Fecha', 'Servicio', 'Pagó', { texto: 'Base', num: true }, { texto: 'Insumos', num: true }, 'Regla', { texto: 'Honorario', num: true }]}>
        {m.filas.map((f) => <div key={f.id} role="row" className="ck-fila">
          <Celda etiqueta="Fecha"><span className="tabular-nums">{fechaCorta(f.fecha)}</span></Celda>
          <div className="ck-fila__main ck-fila__t" role="cell"><b>{f.servicio}</b>{(f.base < 0 || f.liquidada) && <small className="block text-muted-foreground">
            {[f.base < 0 && 'Anulación', f.liquidada && `En la liquidación ${f.liquidada}`].filter(Boolean).join(' · ')}</small>}</div>
          <Celda etiqueta="Pagó">{f.origen === 'ars' ? f.ars ?? 'ARS' : 'Paciente'}</Celda>
          <Celda etiqueta="Base" num><span className="tabular-nums">{money(f.base)}</span></Celda>
          <Celda etiqueta="Insumos" num><span className="tabular-nums">{f.descontado ? `−${money(f.descontado)}` : '—'}</span></Celda>
          <Celda etiqueta="Regla"><span className={f.excluida ? 'text-muted-foreground' : undefined}>{f.motivo}</span></Celda>
          <Celda etiqueta="Honorario" num><b className="tabular-nums">{money(f.actual)}</b></Celda>
        </div>)}
      </Tabla>
    </Bloque>
  );
}
