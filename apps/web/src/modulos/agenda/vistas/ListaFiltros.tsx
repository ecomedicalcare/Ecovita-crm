import { HUNDIDO } from '../clasesResumen';
import { cn } from '@/lib/utils';
import { FILTROS } from './clasesLista';
import { useState } from 'react';
import type { CitaAgenda } from '@ecovita/shared';
import { Boton, Icono } from '@/kit';
import { ESTADOS_LISTA, FILTRO_LISTA_VACIO, cuantosFiltros, opcionesLista, type FiltroLista } from './listaFiltro';
import { vis } from '../util';
import '@/kit/estilos/modulos/agenda.css';

/**
 * La barra de la vista Lista: fechas rápidas (Hoy, 7 días, Este mes) o el rango, los estados con su conteo (varios a la
 * vez), pago, método de pago, origen, estudio y médico, las fichas de lo aplicado con su ✕, «Limpiar» e «Imprimir».
 * Orden (pedido de Carlos, 20-nov-2026: «muy apilado»): 1) fechas, conteo y acciones; 2) estados; los 5 selectores van en
 * «Más filtros» (plegado; se abre solo si alguno está aplicado), con su etiqueta visible, como en Evaluación médica.
 */
interface Props {
  citas: CitaAgenda[]; f: FiltroLista; poner: (c: Partial<FiltroLista>) => void; hoy: string; desde: string; hasta: string;
  rango: (d: string, h: string) => void; imprimir: () => void; n: number;
}
const sumar = (f: string, d: number) => { const x = new Date(`${f}T12:00:00Z`); x.setUTCDate(x.getUTCDate() + d); return x.toISOString().slice(0, 10); };

export function ListaFiltros({ citas, f, poner, hoy, desde, hasta, rango, imprimir, n }: Props) {
  const o = opcionesLista(citas), activos = cuantosFiltros(f);
  const nSel = [f.pago, f.metodo, f.origen, f.estudio, f.medico].filter(Boolean).length;
  const [mas, setMas] = useState(nSel > 0);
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
  const sel = (etq: string, v: string | number, fn: (v: string) => void, ops: [string, string][]) => (
    <label className="ck-field"><span className="ck-label">{etq}</span>
      <select className="ck-select" value={v || ''} onChange={(e) => fn(e.target.value)}>{ops.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>
  );
  return (
    <div className={cn(FILTROS.raiz, 'ck-apilado')}>
      <div className={FILTROS.fila}>
        <div className={FILTROS.rapidos} role="group" aria-label="Fechas rápidas">
          {rapidos.map(([t, d, h]) => <button key={t} type="button" className={FILTROS.chip(desde === d && hasta === h)} onClick={() => rango(d, h)}>{t}</button>)}
        </div>
        <div className={FILTROS.rango} role="group" aria-label="Rango de fechas">
          <input type="date" className="ck-input" aria-label="Desde" value={desde} onChange={(e) => e.target.value && rango(e.target.value, hasta < e.target.value ? e.target.value : hasta)} />
          <span aria-hidden="true">—</span>
          <input type="date" className="ck-input" aria-label="Hasta" value={hasta} min={desde} onChange={(e) => e.target.value && rango(desde, e.target.value)} />
        </div>
        <span className={FILTROS.derecha}><span className="ck-hint">{n} de {citas.length} cita{citas.length === 1 ? '' : 's'}</span>
          <Boton variante="ghost" className={mas || nSel ? HUNDIDO : undefined} tamano="sm" icono="sliders-horizontal" aria-expanded={mas} aria-controls="agLfMas" onClick={() => setMas((v) => !v)}>
            Más filtros{nSel > 0 && <span className={FILTROS.cuenta}>{nSel}</span>}</Boton>
          <Boton variante="ghost" tamano="sm" icono="printer" disabled={!n} onClick={imprimir}>Imprimir lista</Boton></span>
      </div>
      <div className={FILTROS.estados} role="group" aria-label="Estados">
        {ESTADOS_LISTA.map(([k, t]) => { const c = citas.filter((x) => vis(x) === k).length, on = f.estados.includes(k);
          return <button key={k} type="button" aria-pressed={on} className={FILTROS.chip(on)} onClick={() => poner({ estados: on ? f.estados.filter((x) => x !== k) : [...f.estados, k] })}>{t} <b>{c}</b></button>; })}
      </div>
      <div id="agLfMas" className={FILTROS.mas} hidden={!mas}>
        {sel('Pago', f.pago, (v) => poner({ pago: v as FiltroLista['pago'] }), [['', 'Cobradas y pendientes'], ['cobradas', 'Cobradas'], ['porcobrar', 'Por cobrar']])}
        {sel('Método de pago', f.metodo, (v) => poner({ metodo: v }), [['', 'Todos los métodos'], ...o.metodos.map((m): [string, string] => [m, m])])}
        {sel('Origen', f.origen, (v) => poner({ origen: v as FiltroLista['origen'] }), [['', 'Web y personal'], ['web', 'Web (página)'], ['admin', 'Personal (Ecognia)']])}
        {sel('Estudio', f.estudio, (v) => poner({ estudio: v }), [['', 'Todos los estudios'], ...o.estudios.map((x): [string, string] => [x, x])])}
        {sel('Médico', f.medico, (v) => poner({ medico: Number(v) || 0 }), [['', 'Todos los médicos'], ...o.medicos.map(([id, nm]): [string, string] => [String(id), nm])])}
      </div>
      {activos > 0 && <div className={FILTROS.fichas} aria-label="Filtros aplicados">
        {fichas.map(([t, quitar]) => <button key={t} type="button" className={FILTROS.ficha} onClick={quitar} aria-label={`Quitar filtro ${t}`}>{t} <Icono n="x" /></button>)}
        <button type="button" className={FILTROS.limpiar} onClick={() => poner(FILTRO_LISTA_VACIO)}><Icono n="filter-x" /> Limpiar</button>
      </div>}
    </div>
  );
}
