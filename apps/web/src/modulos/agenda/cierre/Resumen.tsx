import type { Cierre } from '../api';
import { Boton } from '@/kit';
import { dinero, h12 } from '../util';

/** Piezas del cierre de caja: por método (y banco), la serie por día o mes y la lista de cobros para elegir. */
const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const etq = (k: string) => (k.length === 7 ? `${MES[Number(k.slice(5, 7)) - 1]} ${k.slice(2, 4)}` : `${k.slice(8, 10)}/${k.slice(5, 7)}`);

export function Metodos({ d }: { d: Cierre }) {
  const cnt = (n: number, pac: number) => (d.nombres ? `${n} cobro${n === 1 ? '' : 's'}` : `${pac} paciente${pac === 1 ? '' : 's'}`);
  return (
    <section className="ag-cie__sec">
      <h5>Por método de pago</h5>
      <ul className="ag-cie__met">
        {d.metodos.map((m) => (
          <li key={m.nombre}>
            <div className="ag-cie__fila"><b>{m.nombre}</b><small>{cnt(m.n, m.pac)}</small><span>{dinero(m.total)}</span></div>
            <i className="ag-cie__barra" style={{ ['--p' as string]: `${d.total ? (m.total / d.total) * 100 : 0}%` }} />
            {m.bancos.map((b) => <div key={b.nombre} className="ag-cie__fila is-sub"><span>{b.nombre}</span><small>{cnt(b.n, b.pac)}</small><span>{dinero(b.total)}</span></div>)}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Serie({ d }: { d: Cierre }) {
  const max = Math.max(...d.serie.map((s) => s.total), 1);
  return (
    <section className="ag-cie__sec">
      <h5>Por {d.porMes ? 'mes' : 'día'}</h5>
      <div className="ag-cie__serie" role="img" aria-label={`Cobrado por ${d.porMes ? 'mes' : 'día'}`}>
        {d.serie.map((s) => (
          <span key={s.k} title={`${etq(s.k)} · ${dinero(s.total)} · ${s.n} cobros`} className={s.total ? '' : 'is-cero'}>
            <i style={{ height: `${Math.max(2, (s.total / max) * 100)}%` }} /><small>{etq(s.k)}</small>
          </span>
        ))}
      </div>
    </section>
  );
}

export function Cobros({ d, fuera, alternar, todos }: { d: Cierre; fuera: number[]; alternar: (id: number) => void; todos: () => void }) {
  return (
    <section className="ag-cie__sec">
      <h5>Cobros <small>Desmarca los que no entran en este cierre</small>{fuera.length > 0 && <Boton variante="ghost" tamano="sm" icono="rotate-ccw" onClick={todos}>Incluir todos</Boton>}</h5>
      <ul className="ag-cie__lista">
        {d.cobros.map((c) => (
          <li key={c.id} className={fuera.includes(c.id) ? 'is-fuera' : ''}>
            <label>
              <input type="checkbox" checked={!fuera.includes(c.id)} onChange={() => alternar(c.id)} aria-label={`Incluir el cobro ${c.nombre ?? `#${c.id}`}`} />
              <span><b>{c.nombre ?? `Cobro #${c.id}`}</b><small>{c.metodo}{c.banco ? ` · ${c.banco}` : ''} · {c.f.slice(8, 10)}/{c.f.slice(5, 7)} {h12(c.f.slice(11, 16))}</small></span>
              <span className="ag-cie__monto">{dinero(c.monto)}</span>
            </label>
          </li>
        ))}
      </ul>
    </section>
  );
}
