import { useState } from 'react';
import type { FichaEmp } from '@ecovita/shared';
import { Boton, Celda, Filas, Icono, Vacio } from '@/kit';

const cuando = (f: string) => { const [d = '', h = ''] = f.split(' '); return `${d.split('-').reverse().join('/')} ${h.slice(0, 5)}`; };

/** Pestaña Correos: lo que se le ha enviado a la empresa (evaluaciones y reportes), con filtro por resultado. */
export function Correos({ d, enviar }: { d: FichaEmp; enviar: () => void }) {
  const [res, setRes] = useState('');
  const filas = d.envios.filter((x) => !res || (res === 'ok') === x.ok);
  if (!d.envios.length) return <Vacio icono="send" titulo="Aún no se le ha enviado ningún correo"
    detalle="Envíale las evaluaciones o el reporte de salud." extra={<Boton variante="primary" tamano="sm" icono="mail" onClick={enviar}>Enviar evaluaciones</Boton>} />;
  return (
    <section className="ck-card ck-lista">
      <div className="ck-lista__tools">
        <select className="ck-select" aria-label="Resultado" value={res} onChange={(e) => setRes(e.target.value)}>
          <option value="">Todos los resultados</option><option value="ok">Enviados</option><option value="error">Fallidos</option></select>
        <span className="ck-mini-note">{filas.length} de {d.envios.length}</span>
      </div>
      {!filas.length ? <Vacio icono="search-x" titulo="Ninguno con ese resultado" detalle="Elige otro resultado." /> : (
        <Filas etiqueta="Correos enviados" cols="minmax(7rem, .7fr) minmax(12rem, 1.4fr) minmax(12rem, 1.6fr) minmax(8rem, .9fr) minmax(7rem, .7fr)"
          cabeceras={['Fecha', 'Para', 'Asunto', 'Adjuntos', 'Resultado']} acciones={false}>
          {filas.map((x, i) => (
            <div key={i} role="row" className="ck-fila">
              <div className="ck-fila__main ck-fila__t" role="cell"><b className="tabular-nums">{cuando(x.fecha)}</b>{x.por && <small>{x.por}</small>}</div>
              <Celda etiqueta="Para"><span className="wrap-anywhere">{x.para}</span></Celda>
              <Celda etiqueta="Asunto">{x.asunto}</Celda>
              <Celda etiqueta="Adjuntos"><span className="flex flex-wrap gap-1">
                {x.reporte && <span className="ck-tag ck-tag--info"><Icono n="chart-column" /> Reporte</span>}
                {x.evaluaciones > 0 && <span className="ck-tag ck-tag--viol"><Icono n="stethoscope" /> {x.evaluaciones} eval.</span>}
                {!x.reporte && !x.evaluaciones && '—'}</span></Celda>
              <Celda etiqueta="Resultado">{x.ok ? <span className="ck-tag ck-tag--ok"><Icono n="circle-check" /> Enviado</span>
                : <span className="ck-tag ck-tag--danger" title={x.detalle}><Icono n="circle-x" /> Falló</span>}</Celda>
            </div>
          ))}
        </Filas>
      )}
    </section>
  );
}
