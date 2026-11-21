import { useState } from 'react';
import type { FiltrosRs } from '@ecovita/shared';
import { Alternar, Boton, Icono, Interruptor, fecha } from '@/kit';
import type { OpcionesRs } from './api';

/**
 * Filtros del reporte (filtros de reporte-salud.php): empresa a la vista, atajos de período (Este mes · 3 meses · Este año ·
 * Todo) y «Más filtros» con fechas, sexo, edad, estado y «todas las evaluaciones» (auditoría). Lo aplicado queda como
 * fichas que se quitan con un toque. Por defecto solo evaluaciones firmadas y una por persona (decisión de Carlos).
 */
export type PonerRs = (c: Partial<FiltrosRs>) => void;
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
function periodos(): [string, string, string, string][] {
  const h = new Date(), hoy = iso(h), tres = new Date(h); tres.setMonth(h.getMonth() - 3);
  return [['mes', 'Este mes', iso(new Date(h.getFullYear(), h.getMonth(), 1)), hoy], ['3m', 'Últimos 3 meses', iso(tres), hoy], ['anio', 'Este año', `${h.getFullYear()}-01-01`, hoy]];
}
const ESTADO = { finalizado: 'Solo firmadas', borrador: 'Solo borradores', todos: 'Firmadas y borradores' } as const;

export function FiltrosRsBar({ f, op, poner, quitar }: { f: FiltrosRs; op: OpcionesRs; poner: PonerRs; quitar: () => void }) {
  const [abierto, setAbierto] = useState(false);
  const per = periodos(), activo = per.find(([, , d, h]) => f.desde === d && f.hasta === h)?.[0];
  const emp = op.empresas.find((x) => x.id === f.empresa);
  const fichas: [string, string, () => void][] = [];
  if (f.desde || f.hasta) fichas.push([activo ? per.find((x) => x[0] === activo)![1] : `${f.desde ? fecha(f.desde) : '…'} → ${f.hasta ? fecha(f.hasta) : 'hoy'}`, 'calendar', () => poner({ desde: '', hasta: '' })]);
  if (f.sexo) fichas.push([f.sexo === 'M' ? 'Masculino' : 'Femenino', 'user-round', () => poner({ sexo: '' })]);
  if (f.edad_desde || f.edad_hasta) fichas.push([`Edad ${f.edad_desde || '…'}–${f.edad_hasta || '…'}`, 'cake', () => poner({ edad_desde: 0, edad_hasta: 0 })]);
  if (f.estado !== 'finalizado') fichas.push([ESTADO[f.estado], 'circle-dot', () => poner({ estado: 'finalizado' })]);
  if (f.todas) fichas.push(['Todas las evaluaciones', 'layers', () => poner({ todas: false })]);
  const masN = fichas.length - (f.desde && activo ? 1 : 0);
  return (
    <section className="ck-card rs-fil" role="search" aria-label="Filtros del reporte">
      <div className="rs-fil__fila">
        <label className="ck-field rs-fil__emp"><span className="ck-label">Empresa</span>
          <select className="ck-select" value={f.empresa || ''} onChange={(e) => poner({ empresa: Number(e.target.value) || 0 })}>
            <option value="">Todas las empresas</option>{op.empresas.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}</select></label>
        <div className="rs-fil__per" role="group" aria-label="Período">
          {per.map(([k, t, d, h]) => <button key={k} type="button" className={`rs-fil__chip${activo === k ? ' is-on' : ''}`} aria-pressed={activo === k}
            onClick={() => poner(activo === k ? { desde: '', hasta: '' } : { desde: d, hasta: h })}><Icono n="calendar-range" /> {t}</button>)}
          <button type="button" className={`rs-fil__chip${!f.desde && !f.hasta ? ' is-on' : ''}`} aria-pressed={!f.desde && !f.hasta} onClick={() => poner({ desde: '', hasta: '' })}>
            <Icono n="infinity" /> Todo</button>
        </div>
        <Boton variante={abierto ? 'soft' : 'ghost'} icono="sliders-horizontal" aria-expanded={abierto} aria-controls="rsFilMas" onClick={() => setAbierto(!abierto)}>
          Más filtros{masN > 0 && <span className="rs-fil__n">{masN}</span>}</Boton>
      </div>
      <div id="rsFilMas" className={`rs-fil__mas${abierto ? ' is-open' : ''}`} hidden={!abierto}>
        <label className="ck-field"><span className="ck-label">Desde</span><input type="date" className="ck-input" value={f.desde} max={f.hasta || undefined} onChange={(e) => poner({ desde: e.target.value })} /></label>
        <label className="ck-field"><span className="ck-label">Hasta</span><input type="date" className="ck-input" value={f.hasta} min={f.desde || undefined} onChange={(e) => poner({ hasta: e.target.value })} /></label>
        <div className="ck-field"><span className="ck-label">Sexo</span>
          <Alternar etiqueta="Sexo" valor={f.sexo} onCambiar={(v) => poner({ sexo: v as FiltrosRs['sexo'] })} opciones={[{ valor: '', etiqueta: 'Todos' }, { valor: 'M', etiqueta: 'Masculino' }, { valor: 'F', etiqueta: 'Femenino' }]} /></div>
        <div className="ck-field"><span className="ck-label">Edad</span>
          <span className="rs-fil__par">
            <input type="number" className="ck-input" min={0} max={120} placeholder="desde" aria-label="Edad desde" value={f.edad_desde || ''} onChange={(e) => poner({ edad_desde: Number(e.target.value) || 0 })} />
            <input type="number" className="ck-input" min={0} max={120} placeholder="hasta" aria-label="Edad hasta" value={f.edad_hasta || ''} onChange={(e) => poner({ edad_hasta: Number(e.target.value) || 0 })} />
          </span></div>
        <label className="ck-field"><span className="ck-label">Evaluaciones</span>
          <select className="ck-select" value={f.estado} onChange={(e) => poner({ estado: e.target.value as FiltrosRs['estado'] })}>
            {Object.entries(ESTADO).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>
        <div className="ck-field rs-fil__todas">
          <Interruptor etiqueta="Todas las evaluaciones del período (auditoría)" checked={f.todas} onChange={(e) => poner({ todas: e.target.checked })} />
          <small className="ck-hint">Si no, cada persona cuenta una vez, con su última evaluación. Las anuladas nunca cuentan.</small></div>
      </div>
      {(fichas.length > 0 || emp) && <div className="rs-fil__activos" aria-label="Filtros aplicados">
        {emp && <button type="button" className="rs-fil__ficha" onClick={() => poner({ empresa: 0 })} aria-label={`Quitar filtro ${emp.nombre}`}><Icono n="building-2" /> {emp.nombre} <Icono n="x" /></button>}
        {fichas.map(([t, ic, fn]) => <button key={t} type="button" className="rs-fil__ficha" onClick={fn} aria-label={`Quitar filtro ${t}`}><Icono n={ic} /> {t} <Icono n="x" /></button>)}
        <button type="button" className="rs-fil__limpiar" onClick={quitar}>Limpiar todo</button>
      </div>}
    </section>
  );
}
