import { Celda, Icono, Tabla } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { claveSaldoAus, saldoAus } from '../api';
import { APOYO, TITULO } from '../clases';
import { dia } from '../textos';
import { EstadoAus, duracion, nombreAus, rango } from '../ausencias/comun';

/**
 * «Vacaciones y ausencias» en la ficha del empleado (nom-8v §5): el saldo por período (D2) y su historial. Para registrar
 * o aprobar se va a la pestaña Ausencias, donde están los permisos y el flujo completo.
 */
const COLS_P = 'minmax(10rem, 1.3fr) minmax(6rem, .6fr) minmax(6rem, .6fr) minmax(6rem, .6fr) minmax(8rem, .8fr)';
const COLS_H = 'minmax(10rem, 1.2fr) minmax(10rem, 1.1fr) minmax(6rem, .6fr) minmax(7rem, .7fr)';
const ESTADO = { ganandose: 'Se está ganando', disponible: 'Disponible', vencido: 'Vencido' } as const;

export function Vacaciones({ empleado }: { empleado: number }) {
  const { datos: s, error } = useConsulta(claveSaldoAus(empleado), () => saldoAus(empleado));
  if (error && !s) return <p className={APOYO}>No se pudo cargar el saldo de vacaciones.</p>;
  if (!s) return <div className="eco-esqueleto" aria-busy="true"><i /><i /></div>;
  return (
    <div className="ck-apilado">
      <div className="flex flex-col gap-2">
        <h3 className={TITULO}><Icono n="plane" /> Vacaciones · {s.disponible} día(s) disponibles{s.pendientes ? ` · ${s.pendientes} por aprobar` : ''}</h3>
        {s.avisos.map((t) => <span key={t} className="ck-tag ck-tag--warn self-start">{t}</span>)}
      </div>
      {s.periodos.length ? (
        <Tabla etiqueta="Períodos de vacaciones" cols={COLS_P} cabeceras={['Período', { texto: 'Derecho', num: true }, { texto: 'Tomados', num: true }, { texto: 'Quedan', num: true }, 'Estado']} acciones={false}>
          {s.periodos.map((p) => (
            <div key={p.numero} role="row" className="ck-fila">
              <div className="ck-fila__main ck-fila__t" role="cell"><b>Período {p.numero}</b><small>Trabajado del {dia(p.trabajadoDesde)} al {dia(p.trabajadoHasta)}</small></div>
              <Celda etiqueta="Derecho" num><span>{p.derecho}</span></Celda>
              <Celda etiqueta="Tomados" num><span>{p.tomados}</span></Celda>
              <Celda etiqueta="Quedan" num><b>{p.saldo}</b></Celda>
              <Celda etiqueta="Estado"><span className={`ck-tag ${p.estado === 'vencido' ? 'ck-tag--warn' : p.estado === 'disponible' ? 'ck-tag--ok' : ''}`.trim()}>{ESTADO[p.estado]}</span>
                {p.estado !== 'ganandose' && <small>Vence el {dia(p.vence)}</small>}</Celda>
            </div>))}
        </Tabla>
      ) : <p className={APOYO}>Todavía no tiene días de vacaciones: entró el {dia(s.ingreso)} y el primer proporcional llega a los 5 meses.</p>}
      <h3 className={TITULO}><Icono n="calendar-clock" /> Ausencias</h3>
      {s.historial.length ? (
        <Tabla etiqueta="Ausencias del empleado" cols={COLS_H} cabeceras={['Tipo', 'Fechas', { texto: 'Días', num: true }, 'Estado']} acciones={false}>
          {s.historial.map((a) => (
            <div key={a.id} role="row" className="ck-fila">
              <div className="ck-fila__main ck-fila__t" role="cell"><b>{nombreAus(a)}</b>{a.motivo && <small>{a.motivo}</small>}</div>
              <Celda etiqueta="Fechas"><span>{rango(a)}</span></Celda>
              <Celda etiqueta="Días" num><span>{duracion(a)}</span></Celda>
              <Celda etiqueta="Estado"><EstadoAus e={a.estado} /></Celda>
            </div>))}
        </Tabla>
      ) : <p className={APOYO}>No tiene vacaciones, licencias ni permisos registrados.</p>}
    </div>
  );
}
