import { useState } from 'react';
import type { FichaEmp } from '@ecovita/shared';
import { Boton, Celda, CeldaTitulo, Fila, Lista, Seleccion, Tabla, Vacio } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { BARRA } from '../clases';

const TODOS = '_todos';

const cuando = (f: string) => { const [d = '', h = ''] = f.split(' '); return `${d.split('-').reverse().join('/')} ${h.slice(0, 5)}`; };

/** Pestaña Correos: lo que se le ha enviado a la empresa (evaluaciones y reportes), con filtro por resultado. */
export function Correos({ d, enviar }: { d: FichaEmp; enviar: () => void }) {
  const [res, setRes] = useState('');
  const filas = d.envios.filter((x) => !res || (res === 'ok') === x.ok);
  if (!d.envios.length) return <Vacio icono="send" titulo="Aún no se le ha enviado ningún correo"
    detalle="Envíale las evaluaciones o el reporte de salud." extra={<Boton variante="primary" tamano="sm" icono="mail" onClick={enviar}>Enviar evaluaciones</Boton>} />;
  return (
    <Lista etiqueta="Correos enviados">
      <div className={BARRA}>
        <Seleccion className="sm:w-56" aria-label="Resultado" valor={res || TODOS} onCambiar={(v) => setRes(v === TODOS ? '' : v)}
          opciones={[{ valor: TODOS, etiqueta: 'Todos los resultados' }, { valor: 'ok', etiqueta: 'Enviados' }, { valor: 'error', etiqueta: 'Fallidos' }]} />
        <span className="text-sm text-muted-foreground tabular-nums">{filas.length} de {d.envios.length}</span>
      </div>
      {!filas.length ? <Vacio icono="search-x" titulo="Ninguno con ese resultado" detalle="Elige otro resultado." /> : (
        <Tabla etiqueta="Correos enviados" cols="minmax(7rem, .7fr) minmax(12rem, 1.4fr) minmax(12rem, 1.6fr) minmax(8rem, .9fr) minmax(7rem, .7fr)"
          cabeceras={['Fecha', 'Para', 'Asunto', 'Adjuntos', 'Resultado']} acciones={false}>
          {filas.map((x, i) => (
            <Fila key={i}>
              <CeldaTitulo><b className="tabular-nums">{cuando(x.fecha)}</b>{x.por && <small>{x.por}</small>}</CeldaTitulo>
              <Celda etiqueta="Para"><span className="wrap-anywhere">{x.para}</span></Celda>
              <Celda etiqueta="Asunto">{x.asunto}</Celda>
              <Celda etiqueta="Adjuntos"><span className="flex flex-wrap gap-1">
                {x.reporte && <Insignia tono="info" icono="chart-column">Reporte</Insignia>}
                {x.evaluaciones > 0 && <Insignia tono="info" icono="stethoscope">{x.evaluaciones} eval.</Insignia>}
                {!x.reporte && !x.evaluaciones && '—'}</span></Celda>
              <Celda etiqueta="Resultado">{x.ok ? <Insignia tono="ok" icono="circle-check">Enviado</Insignia>
                : <span title={x.detalle}><Insignia tono="peligro" icono="circle-x">Falló</Insignia></span>}</Celda>
            </Fila>
          ))}
        </Tabla>
      )}
    </Lista>
  );
}
