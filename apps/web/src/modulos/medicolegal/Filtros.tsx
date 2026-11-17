import { useEffect, useState } from 'react';
import type { OpcionesDlBandeja } from '@ecovita/shared';
import { Boton, Icono } from '@/kit';
import type { FiltrosDl } from './api';
import { dmy } from './util';

/** DocFiltros (documentos_legales.js): búsqueda («/» y 320 ms), chips que se quitan, atajos sin filtros y panel de filtros. */
type Poner = (c: Partial<FiltrosDl>) => void;
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
function rango(r: string) {
  const hoy = new Date(), d0 = new Date(hoy);
  let desde = '', hasta = iso(hoy);
  if (r === 'hoy') desde = hasta;
  if (r === '7d') { d0.setDate(d0.getDate() - 6); desde = iso(d0); }
  if (r === '90d') { d0.setDate(d0.getDate() - 89); desde = iso(d0); }
  if (r === 'mes') desde = iso(new Date(hoy.getFullYear(), hoy.getMonth(), 1));
  if (r === 'anio') desde = iso(new Date(hoy.getFullYear(), 0, 1));
  if (r === 'mes_ant') { desde = iso(new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1)); hasta = iso(new Date(hoy.getFullYear(), hoy.getMonth(), 0)); }
  return { desde, hasta };
}
const RANGOS = [['hoy', 'Hoy'], ['7d', '7 días'], ['mes', 'Este mes'], ['mes_ant', 'Mes anterior'], ['90d', '90 días'], ['anio', 'Este año']];
const SUG: [string, string, string, Partial<FiltrosDl>][] = [['mes', 'calendar-days', 'Este mes', rango('mes')], ['con_proc', 'stethoscope', 'Con procedimiento', { proc: '__con__' }],
  ['modo', 'tablet', 'Modo paciente', { modo: 'paciente' }], ['rep', 'users', 'Representante', { firmante: 'representante' }]];
export const LIMPIO: Partial<FiltrosDl> = { q: '', tipo: '', proc: '', medico: '', desde: '', hasta: '', firmante: '', modo: '' };

export function Filtros({ f, poner, op }: { f: FiltrosDl; poner: Poner; op: OpcionesDlBandeja }) {
  const [q, setQ] = useState(f.q);
  const [abierto, setAbierto] = useState(() => !!(f.tipo || f.proc || f.medico || f.desde || f.hasta || f.firmante));
  useEffect(() => { setQ(f.q); }, [f.q]);
  useEffect(() => { const t = window.setTimeout(() => { if (q.trim() !== f.q) poner({ q: q.trim() }); }, 320); return () => window.clearTimeout(t); }, [q]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test((document.activeElement as HTMLElement)?.tagName ?? '') && !document.querySelector('.ck-drawer.is-open, .swal2-container, .ck-modal')) { e.preventDefault(); document.getElementById('dlgQ')?.focus(); } };
    document.addEventListener('keydown', k); return () => document.removeEventListener('keydown', k);
  }, []);
  const tipoN = op.plantillasFiltro.find((t) => String(t.id) === f.tipo)?.nombre ?? f.tipo;
  const medN = op.medicos.find((m) => String(m.id) === f.medico)?.nombre ?? f.medico;
  const chips: [string, string, string, Partial<FiltrosDl>][] = [];
  if (f.tipo) chips.push(['tipo', 'file-text', tipoN, { tipo: '' }]);
  if (f.proc) chips.push(['proc', 'stethoscope', f.proc === '__ninguno__' ? 'Sin procedimiento' : f.proc === '__con__' ? 'Con procedimiento' : f.proc, { proc: '' }]);
  if (f.medico) chips.push(['medico', 'user-round', medN, { medico: '' }]);
  if (f.desde || f.hasta) chips.push(['fechas', 'calendar-days', `${f.desde ? dmy(f.desde) : '…'} – ${f.hasta ? dmy(f.hasta) : 'hoy'}`, { desde: '', hasta: '' }]);
  if (f.firmante) chips.push(['firmante', 'users', 'Representante o tutor', { firmante: '' }]);
  if (f.modo) chips.push(['modo', 'tablet', 'Firmado en modo paciente', { modo: '' }]);
  const sel = (k: keyof FiltrosDl) => ({ value: f[k], onChange: (e: React.ChangeEvent<HTMLSelectElement | HTMLInputElement>) => poner({ [k]: e.target.value }) });
  return (
    <section className="ck-card dlg-filtros">
      <div className="dlg-filtros__fila">
        <label className="ck-search dlg-search"><Icono n="search" />
          <input type="search" id="dlgQ" className="ck-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Paciente, cédula, DL-2026-…, estudio o médico" autoComplete="off" aria-label="Buscar documentos" />
          <span className="ck-kbd">/</span></label>
        <div className="dlg-chips-host"><div className="dlg-chips dlg-sx" aria-live="polite">
          {chips.length ? chips.map(([k, ico, t, c]) => <span key={k} className="dlg-chip"><Icono n={ico} />{t}<button type="button" aria-label="Quitar filtro" onClick={() => poner(c)}><Icono n="x" /></button></span>)
            : SUG.map(([k, ico, t, c]) => <button key={k} type="button" className="dlg-chip dlg-chip--sug" onClick={() => poner(c)}><Icono n={ico} />{t}</button>)}
        </div></div>
        <Boton variante="ghost" tamano="sm" icono="sliders-horizontal" className="dlg-btn-filtros" aria-expanded={abierto} onClick={() => setAbierto(!abierto)}>
          Filtros {chips.length > 0 && <span className="dlg-badge">{chips.length}</span>}</Boton>
      </div>
      {abierto && <div className="dlg-filtros__panel">
        <div className="dlg-fgrid">
          <label className="ck-field"><span className="ck-label">Tipo de documento</span><select className="ck-select" {...sel('tipo')}><option value="">Todos los tipos</option>
            {op.plantillasFiltro.map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}</select></label>
          <label className="ck-field"><span className="ck-label">Procedimiento / estudio</span><select className="ck-select" {...sel('proc')}><option value="">Todos</option>
            <option value="__ninguno__">Sin procedimiento</option>{f.proc === '__con__' && <option value="__con__">Con procedimiento</option>}{op.procUsados.map((p) => <option key={p} value={p}>{p}</option>)}</select></label>
          <label className="ck-field"><span className="ck-label">Médico que realiza</span><select className="ck-select" {...sel('medico')}><option value="">Todos los médicos</option>
            {op.medicos.map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}</select></label>
          <label className="ck-field"><span className="ck-label">Desde</span><input type="date" className="ck-input ck-date" {...sel('desde')} /></label>
          <label className="ck-field"><span className="ck-label">Hasta</span><input type="date" className="ck-input ck-date" {...sel('hasta')} /></label>
          <label className="ck-field"><span className="ck-label">Quién firmó</span><select className="ck-select" {...sel('firmante')}><option value="">Cualquiera</option><option value="representante">Representante o tutor</option></select></label>
        </div>
        <div className="dlg-filtros__pie">
          <div className="dlg-rangos-host"><div className="dlg-rangos dlg-sx" role="group" aria-label="Rangos rápidos">
            {RANGOS.map(([k, t]) => <button key={k} type="button" onClick={() => poner(rango(k!))}>{t}</button>)}</div></div>
          <label className="dlg-inline"><span>Orden</span><select className="ck-select" {...sel('orden')}><option value="fecha_desc">Más recientes</option><option value="fecha_asc">Más antiguos</option>
            <option value="paciente_asc">Paciente (A–Z)</option><option value="tipo_asc">Tipo de documento</option></select></label>
          <label className="dlg-inline"><span>Por página</span><select className="ck-select" {...sel('per')}><option>10</option><option>20</option><option>50</option></select></label>
          <Boton variante="ghost" tamano="sm" icono="filter-x" onClick={() => { setQ(''); poner(LIMPIO); }}>Quitar filtros</Boton>
        </div>
      </div>}
    </section>
  );
}
