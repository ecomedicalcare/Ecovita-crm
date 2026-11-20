import type { CitaAgenda } from '@ecovita/shared';
import { Boton, Icono } from '@/kit';
import { ESTADOS_LISTA, FILTRO_LISTA_VACIO, cuantosFiltros, opcionesLista, type FiltroLista } from './listaFiltro';
import { vis } from '../util';

/**
 * La barra de la vista Lista: fechas rápidas (Hoy, 7 días, Este mes) o el rango, los estados con su conteo (varios a la
 * vez), pago, método de pago, origen, estudio y médico, las fichas de lo aplicado con su ✕, «Limpiar» e «Imprimir».
 */
interface Props {
  citas: CitaAgenda[]; f: FiltroLista; poner: (c: Partial<FiltroLista>) => void; hoy: string; desde: string; hasta: string;
  rango: (d: string, h: string) => void; imprimir: () => void; n: number;
}
const sumar = (f: string, d: number) => { const x = new Date(`${f}T12:00:00Z`); x.setUTCDate(x.getUTCDate() + d); return x.toISOString().slice(0, 10); };

export function ListaFiltros({ citas, f, poner, hoy, desde, hasta, rango, imprimir, n }: Props) {
  const o = opcionesLista(citas), activos = cuantosFiltros(f);
  const finMes = `${hoy.slice(0, 7)}-${String(new Date(Date.UTC(+hoy.slice(0, 4), +hoy.slice(5, 7), 0)).getUTCDate()).padStart(2, '0')}`;
  const rapidos: [string, string, string][] = [['Hoy', hoy, hoy], ['7 días', hoy, sumar(hoy, 6)], ['Este mes', `${hoy.slice(0, 7)}-01`, finMes]];
  const fichas: [string, () => void][] = [
    ...f.estados.map((s): [string, () => void] => [ESTADOS_LISTA.find(([k]) => k === s)?.[1] ?? s, () => poner({ estados: f.estados.filter((x) => x !== s) })]),
    ...(f.pago ? [[f.pago === 'cobradas' ? 'Cobradas' : 'Por cobrar', () => poner({ pago: '' })] as [string, () => void]] : []),
    ...(f.metodo ? [[f.metodo, () => poner({ metodo: '' })] as [string, () => void]] : []),
    ...(f.origen ? [[f.origen === 'web' ? 'Web' : 'Personal', () => poner({ origen: '' })] as [string, () => void]] : []),
    ...(f.estudio ? [[f.estudio, () => poner({ estudio: '' })] as [string, () => void]] : []),
    ...(f.medico ? [[o.medicos.find(([id]) => id === f.medico)?.[1] ?? 'Médico', () => poner({ medico: 0 })] as [string, () => void]] : []),
  ];
  return (
    <div className="ag-lf ck-apilado">
      <div className="ag-lf__fila">
        <div className="ag-lf__rap" role="group" aria-label="Fechas rápidas">
          {rapidos.map(([t, d, h]) => <button key={t} type="button" className={`ag-lf__chip${desde === d && hasta === h ? ' is-on' : ''}`} onClick={() => rango(d, h)}>{t}</button>)}
        </div>
        <label className="ag-lf__f">Desde <input type="date" className="ck-input" value={desde} onChange={(e) => e.target.value && rango(e.target.value, hasta < e.target.value ? e.target.value : hasta)} /></label>
        <label className="ag-lf__f">Hasta <input type="date" className="ck-input" value={hasta} min={desde} onChange={(e) => e.target.value && rango(desde, e.target.value)} /></label>
        <span className="ag-lf__der"><span className="ck-hint">{n} de {citas.length} cita{citas.length === 1 ? '' : 's'}</span>
          <Boton variante="ghost" tamano="sm" icono="printer" disabled={!n} onClick={imprimir}>Imprimir lista</Boton></span>
      </div>
      <div className="ag-lf__est" role="group" aria-label="Estados">
        {ESTADOS_LISTA.map(([k, t]) => { const c = citas.filter((x) => vis(x) === k).length, on = f.estados.includes(k);
          return <button key={k} type="button" aria-pressed={on} className={`ag-lf__chip is-${k}${on ? ' is-on' : ''}`} onClick={() => poner({ estados: on ? f.estados.filter((x) => x !== k) : [...f.estados, k] })}>{t} <b>{c}</b></button>; })}
      </div>
      <div className="ag-lf__sel">
        <select className="ck-select" aria-label="Pago" value={f.pago} onChange={(e) => poner({ pago: e.target.value as FiltroLista['pago'] })}><option value="">Cobradas y pendientes</option><option value="cobradas">Cobradas</option><option value="porcobrar">Por cobrar</option></select>
        <select className="ck-select" aria-label="Método de pago" value={f.metodo} onChange={(e) => poner({ metodo: e.target.value })}><option value="">Todos los métodos</option>{o.metodos.map((m) => <option key={m}>{m}</option>)}</select>
        <select className="ck-select" aria-label="Origen" value={f.origen} onChange={(e) => poner({ origen: e.target.value as FiltroLista['origen'] })}><option value="">Web y personal</option><option value="web">Web (página)</option><option value="admin">Personal (Ecognia)</option></select>
        <select className="ck-select" aria-label="Estudio" value={f.estudio} onChange={(e) => poner({ estudio: e.target.value })}><option value="">Todos los estudios</option>{o.estudios.map((x) => <option key={x}>{x}</option>)}</select>
        <select className="ck-select" aria-label="Médico" value={f.medico || ''} onChange={(e) => poner({ medico: Number(e.target.value) || 0 })}><option value="">Todos los médicos</option>{o.medicos.map(([id, nm]) => <option key={id} value={id}>{nm}</option>)}</select>
      </div>
      {activos > 0 && <div className="ag-lf__fichas" aria-label="Filtros aplicados">
        {fichas.map(([t, quitar]) => <button key={t} type="button" className="ag-lf__ficha" onClick={quitar} aria-label={`Quitar filtro ${t}`}>{t} <Icono n="x" /></button>)}
        <button type="button" className="ag-lf__limpiar" onClick={() => poner(FILTRO_LISTA_VACIO)}><Icono n="filter-x" /> Limpiar</button>
      </div>}
    </div>
  );
}
