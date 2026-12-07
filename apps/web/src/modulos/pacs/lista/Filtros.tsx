import { useState } from 'react';
import { MODALIDADES_PACS, MODALIDAD_PACS, type FiltrosPacs, type OpcionesPacs } from '@ecovita/shared';
import { Icono, Interruptor, fecha } from '@/kit';
import { nombreMed, sigla } from '../comun/piezas';

/**
 * Filtros de la lista (pacs.php): búsqueda («/» la enfoca), modalidad en fichas de un toque, «Urgentes» a la vista (como
 * en el CRM, antes del botón de filtros) y el botón de filtros (solo ícono, con el número de filtros puestos) que abre
 * radiólogo, vigencia del informe y fechas. Lo aplicado queda a la vista como fichas que se quitan.
 */
export type PonerPacs = (c: Partial<Record<keyof FiltrosPacs | 'p', string | number | boolean>>) => void;
const VIG: [string, string][] = [['vigente', 'Informe vigente'], ['por_vencer', 'Vence en 30 días'], ['vencido', 'Informe vencido'], ['sin_informe', 'Sin informe firmado']];

export function FiltrosPacsUI({ f, op, q, setQ, poner, quitar }: { f: FiltrosPacs; op: OpcionesPacs; q: string; setQ: (x: string) => void; poner: PonerPacs; quitar: () => void }) {
  const [abierto, setAbierto] = useState(false);
  const med = op.medicos.find((m) => m.id === f.medico);
  const fichas: [string, string, () => void][] = [];
  if (f.desde || f.hasta) fichas.push([`${f.desde ? fecha(f.desde) : '…'} → ${f.hasta ? fecha(f.hasta) : '…'}`, 'calendar', () => poner({ desde: '', hasta: '' })]);
  if (med) fichas.push([nombreMed(`${med.nombre} ${med.apellido}`, med.sexo), 'stethoscope', () => poner({ medico: 0 })]);
  if (f.vigencia) fichas.push([VIG.find(([k]) => k === f.vigencia)?.[1] ?? f.vigencia, 'calendar-clock', () => poner({ vigencia: '' })]);
  const masN = [f.medico, f.vigencia, f.desde || f.hasta].filter(Boolean).length;
  return (
    <section className="ck-card px-fil" role="search">
      <div className="px-fil__fila">
        <div className="ck-search px-fil__q"><Icono n="search" /><input id="pxBuscar" type="search" className="ck-input" value={q} onChange={(e) => setQ(e.target.value)}
          placeholder="Buscar estudio…" title="Paciente, cédula, número o tipo de estudio" autoComplete="off" aria-label="Buscar" /><span className="ck-kbd">/</span></div>
        <div className="px-fil__mods" role="group" aria-label="Modalidad">
          {MODALIDADES_PACS.map((m) => { const on = f.modalidad === m; return (
            <button key={m} type="button" className={`px-fil__chip${on ? ' is-on' : ''}`} aria-pressed={on} title={MODALIDAD_PACS[m].l}
              style={{ ['--k' as string]: MODALIDAD_PACS[m].color }} onClick={() => poner({ modalidad: on ? '' : m })}><Icono n={MODALIDAD_PACS[m].ico} /> {sigla(m)}</button>); })}
        </div>
        <span className="px-switch" title="Solo estudios urgentes"><Interruptor checked={f.urgente} onChange={(e) => poner({ urgente: e.target.checked })}
          etiqueta={<><Icono n="siren" /> Urgentes</>} /></span>
        <button type="button" className={`ck-iconbtn px-fil__btn${abierto ? ' is-on' : ''}`} aria-expanded={abierto} aria-controls="pxFilMas"
          title={abierto ? 'Ocultar filtros' : 'Más filtros: radiólogo, vigencia y fechas'} aria-label={masN ? `Más filtros (${masN} puestos)` : 'Más filtros'} onClick={() => setAbierto(!abierto)}>
          <Icono n="filter" />{masN > 0 && <span className="px-fil__n">{masN}</span>}</button>
      </div>
      <div id="pxFilMas" className={`px-fil__mas${abierto ? ' is-open' : ''}`} hidden={!abierto}>
        <label className="ck-field"><span className="ck-label">Radiólogo / médico que interpreta</span>
          <select className="ck-select" value={f.medico || ''} onChange={(e) => poner({ medico: Number(e.target.value) || 0 })}>
            <option value="">Todos</option>{op.medicos.map((m) => <option key={m.id} value={m.id}>{nombreMed(`${m.nombre} ${m.apellido}`, m.sexo)}</option>)}</select></label>
        <label className="ck-field"><span className="ck-label">Vigencia del informe</span>
          <select className="ck-select" value={f.vigencia} onChange={(e) => poner({ vigencia: e.target.value })}>
            <option value="">Cualquiera</option>{VIG.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
        <label className="ck-field"><span className="ck-label">Solicitado desde</span><input type="date" className="ck-input" value={f.desde} max={f.hasta || undefined} onChange={(e) => poner({ desde: e.target.value })} /></label>
        <label className="ck-field"><span className="ck-label">Hasta</span><input type="date" className="ck-input" value={f.hasta} min={f.desde || undefined} onChange={(e) => poner({ hasta: e.target.value })} /></label>
      </div>
      {(fichas.length > 0 || f.q) && <div className="px-fil__activos" aria-label="Filtros aplicados">
        {f.q && <button type="button" className="px-fil__ficha" onClick={() => setQ('')}><Icono n="search" /> «{f.q}» <Icono n="x" /></button>}
        {fichas.map(([t, ic, fn]) => <button key={t} type="button" className="px-fil__ficha" onClick={fn} aria-label={`Quitar filtro ${t}`}><Icono n={ic} /> {t} <Icono n="x" /></button>)}
        <button type="button" className="px-fil__limpiar" onClick={quitar}>Limpiar todo</button>
      </div>}
    </section>
  );
}
