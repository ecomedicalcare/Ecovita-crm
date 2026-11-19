import { useState } from 'react';
import type { OpcionesEval } from '@ecovita/shared';
import { Alternar, Boton, Icono, fecha } from '@/kit';
import type { FiltrosEval } from './api';

/**
 * Filtros de la lista (rediseño pedido por Carlos): una barra con la búsqueda, atajos de período de un toque
 * (Hoy · 7 días · Este mes) y «Más filtros», que despliega médico, empresa, fechas, nota de evolución y consentimiento.
 * Lo que esté aplicado queda a la vista como fichas que se quitan con un toque; «Limpiar» lo quita todo.
 */
type Poner = (c: Partial<Record<'desde' | 'hasta' | 'medico' | 'empresa' | 'evolucion' | 'consentimiento', string | number>>) => void;
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
function periodos(): [string, string, string, string][] {
  const h = new Date(), hoy = iso(h), sem = new Date(h); sem.setDate(h.getDate() - 6);
  return [['hoy', 'Hoy', hoy, hoy], ['7d', '7 días', iso(sem), hoy], ['mes', 'Este mes', iso(new Date(h.getFullYear(), h.getMonth(), 1)), hoy]];
}

export function FiltrosEval({ f, op, q, setQ, poner, quitar }: { f: FiltrosEval; op: OpcionesEval; q: string; setQ: (x: string) => void; poner: Poner; quitar: () => void }) {
  const [abierto, setAbierto] = useState(false);
  const per = periodos(), activo = per.find(([, , d, h]) => f.desde === d && f.hasta === h)?.[0];
  const med = op.medicos.find((m) => m.id === f.medico), emp = op.empresas.find((x) => x.id === f.empresa);
  const fichas: [string, string, () => void][] = [
    ...(f.desde || f.hasta ? [[activo ? per.find((x) => x[0] === activo)![1] : `${f.desde ? fecha(f.desde) : '…'} → ${f.hasta ? fecha(f.hasta) : '…'}`, 'calendar', () => poner({ desde: '', hasta: '' })] as [string, string, () => void]] : []),
    ...(med ? [[`${med.nombre} ${med.apellido}`.trim(), 'stethoscope', () => poner({ medico: 0 })] as [string, string, () => void]] : []),
    ...(emp ? [[emp.nombre, 'building-2', () => poner({ empresa: 0 })] as [string, string, () => void]] : []),
    ...(f.evolucion ? [[f.evolucion === 'si' ? 'Con nota de evolución' : 'Sin nota de evolución', 'notebook-pen', () => poner({ evolucion: '' })] as [string, string, () => void]] : []),
    ...(f.consentimiento ? [[f.consentimiento === 'si' ? 'Con consentimiento' : 'Sin consentimiento', 'file-signature', () => poner({ consentimiento: '' })] as [string, string, () => void]] : []),
  ];
  const masN = [f.medico, f.empresa, f.evolucion, f.consentimiento].filter(Boolean).length + (f.desde && !activo ? 1 : 0);
  return (
    <section className="ck-card em-fil" role="search">
      <div className="em-fil__fila">
        <div className="ck-search em-fil__q"><Icono n="search" /><input id="emBuscar" type="search" className="ck-input" value={q} onChange={(e) => setQ(e.target.value)}
          placeholder="Paciente, cédula o código de evaluación…" autoComplete="off" aria-label="Buscar" /><span className="ck-kbd">/</span></div>
        <div className="em-fil__per" role="group" aria-label="Período">
          {per.map(([k, t, d, h]) => <button key={k} type="button" className={`em-fil__chip${activo === k ? ' is-on' : ''}`} aria-pressed={activo === k}
            onClick={() => poner(activo === k ? { desde: '', hasta: '' } : { desde: d, hasta: h })}><Icono n={k === 'hoy' ? 'sun' : 'calendar-range'} /> {t}</button>)}
        </div>
        <Boton variante={abierto ? 'soft' : 'ghost'} icono="sliders-horizontal" aria-expanded={abierto} aria-controls="emFilMas" onClick={() => setAbierto(!abierto)}>
          Más filtros{masN > 0 && <span className="em-fil__n">{masN}</span>}</Boton>
      </div>
      <div id="emFilMas" className={`em-fil__mas${abierto ? ' is-open' : ''}`} hidden={!abierto}>
        <label className="ck-field"><span className="ck-label">Desde</span><input type="date" className="ck-input" value={f.desde} max={f.hasta || undefined} onChange={(e) => poner({ desde: e.target.value })} /></label>
        <label className="ck-field"><span className="ck-label">Hasta</span><input type="date" className="ck-input" value={f.hasta} min={f.desde || undefined} onChange={(e) => poner({ hasta: e.target.value })} /></label>
        <label className="ck-field"><span className="ck-label">Médico que firma</span>
          <select className="ck-select" value={f.medico || ''} onChange={(e) => poner({ medico: Number(e.target.value) || 0 })}>
            <option value="">Todos los médicos</option>{op.medicos.map((m) => <option key={m.id} value={m.id}>{`${m.nombre} ${m.apellido}`.trim()}</option>)}</select></label>
        {op.empresas.length > 0 && <label className="ck-field"><span className="ck-label">Empresa</span>
          <select className="ck-select" value={f.empresa || ''} onChange={(e) => poner({ empresa: Number(e.target.value) || 0 })}>
            <option value="">Todas las empresas</option>{op.empresas.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}</select></label>}
        <div className="ck-field"><span className="ck-label">Nota de evolución</span>
          <Alternar etiqueta="Nota de evolución" valor={f.evolucion} onCambiar={(v) => poner({ evolucion: v })} opciones={[{ valor: '', etiqueta: 'Todas' }, { valor: 'si', etiqueta: 'Con nota' }, { valor: 'no', etiqueta: 'Sin nota' }]} /></div>
        <div className="ck-field"><span className="ck-label">Consentimiento</span>
          <Alternar etiqueta="Consentimiento" valor={f.consentimiento} onCambiar={(v) => poner({ consentimiento: v })} opciones={[{ valor: '', etiqueta: 'Todos' }, { valor: 'si', etiqueta: 'Firmado' }, { valor: 'no', etiqueta: 'Sin firmar' }]} /></div>
      </div>
      {(fichas.length > 0 || f.q) && <div className="em-fil__activos" aria-label="Filtros aplicados">
        {f.q && <button type="button" className="em-fil__ficha" onClick={() => setQ('')}><Icono n="search" /> «{f.q}» <Icono n="x" /></button>}
        {fichas.map(([t, ic, fn]) => <button key={t} type="button" className="em-fil__ficha" onClick={fn} aria-label={`Quitar filtro ${t}`}><Icono n={ic} /> {t} <Icono n="x" /></button>)}
        <button type="button" className="em-fil__limpiar" onClick={quitar}>Limpiar todo</button>
      </div>}
    </section>
  );
}
