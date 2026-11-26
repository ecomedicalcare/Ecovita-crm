import { Boton, Icono, nf } from '@/kit';
import { Seccion } from '../pacientes/Seccion';
import type { EstadoMigracion } from './tipos';
import '@/kit/estilos/modulos/migracion.css';

/** Un área de la copia: sus tablas con lo que hay en MySQL y el resultado de la última copia (escritas, huérfanos, errores). */
export function Area({ a, ocupado, copiar }: { a: EstadoMigracion['areas'][number]; ocupado: string | null; copiar: () => void }) {
  const inf = new Map((a.ultima?.informe ?? []).map((r) => [r.clave, r]));
  return (
    <Seccion ico="table-2" titulo={a.titulo}
      extra={<Boton tamano="sm" icono="copy" ocupado={ocupado === a.clave} disabled={!!ocupado} onClick={copiar} className="ck-sec__end">{a.ultima ? 'Copiar de nuevo' : 'Copiar'}</Boton>}>
      {a.ultima && (
        <p className={`mg-ult ${a.ultima.ok ? 'is-ok' : a.ultima.ok === false ? 'is-error' : ''}`}>
          <Icono n={a.ultima.ok ? 'circle-check' : a.ultima.fin ? 'circle-x' : 'loader'} /> Última copia: {a.ultima.inicio}{a.ultima.fin ? '' : ' (en curso o interrumpida)'}
        </p>
      )}
      <div className="ck-card ck-tablecard">
        <div className="ck-tablewrap">
          <table className="ck-table mg-tabla">
            <thead><tr><th>Tabla</th><th>Origen → destino</th><th className="c-num">En MySQL</th><th className="c-num">Copiadas</th><th>Revisión</th></tr></thead>
            <tbody>
              {a.tablas.map((t) => {
                const r = inf.get(t.clave);
                const cuadra = r && !r.error && r.enDestino === r.leidos;
                return (
                  <tr key={t.clave} className="ck-row">
                    <td className="c-main"><b>{t.titulo}</b></td>
                    <td data-label="Origen → destino"><code>{t.origen}</code> → <code>{t.destino}</code></td>
                    <td className="c-num" data-label="En MySQL">{t.enMysql === null ? <span className="ck-muted">No existe</span> : nf(t.enMysql)}</td>
                    <td className="c-num" data-label="Copiadas">{r ? nf(r.enDestino) : '—'}</td>
                    <td data-label="Revisión">
                      {t.enMysql === null ? <span className="ck-muted">No existe en este CRM · se omite</span>
                        : !r ? <span className="ck-muted">Sin copiar</span>
                        : r.error ? <span className="ck-tag ck-tag--danger" title={r.error}><Icono n="circle-x" /> {r.error.slice(0, 80)}</span>
                          : <span className={`ck-tag ck-tag--${cuadra ? 'ok' : 'warn'}`}><Icono n={cuadra ? 'check' : 'triangle-alert'} /> {cuadra ? 'Cuadra' : `${nf(r.leidos - r.enDestino)} sin copiar`}</span>}
                      {r?.huerfanos.map((h) => <span key={h.columna} className="ck-tag ck-tag--warn" title={`Ejemplos (id en MySQL): ${h.ejemplos.join(', ')}`}><Icono n="link" /> {nf(h.n)} sin {h.columna}</span>)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </Seccion>
  );
}
