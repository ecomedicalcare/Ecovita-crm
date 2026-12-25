import { useState } from 'react';
import { EVOLUCIONES, ESTADOS_NOTA, type EstadoNota, type EvolNota, type FiltrosNotas, type OpcionesNotas, type PaginaNotas } from '@ecovita/shared';
import { Boton, Icono, fecha, nf } from '@/kit';

/**
 * Filtros (sección «Filtros» del CRM, con el orden de Evaluación médica): búsqueda («/»), estado y evolución con sus
 * conteos, fechas rápidas (Hoy · 7 días · Este mes · Mes pasado) y «Más filtros» (médico, fechas, orden, origen y solo con
 * estudios). Se aplican a la tabla, al CSV y a las acciones masivas; lo aplicado queda como fichas que se quitan.
 */
export type PonerNotas = (c: Partial<FiltrosNotas>) => void;
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function periodosNotas(): [string, string, string, string][] {
  const h = new Date(), hoy = iso(h), sem = new Date(h); sem.setDate(h.getDate() - 6);
  const ini = new Date(h.getFullYear(), h.getMonth(), 1), antI = new Date(h.getFullYear(), h.getMonth() - 1, 1), antF = new Date(h.getFullYear(), h.getMonth(), 0);
  return [['hoy', 'Hoy', hoy, hoy], ['7d', '7 días', iso(sem), hoy], ['mes', 'Este mes', iso(ini), hoy], ['mes_ant', 'Mes pasado', iso(antI), iso(antF)]];
}
const ORDENES: [FiltrosNotas['orden'], string][] = [['fecha_desc', 'Más recientes'], ['fecha_asc', 'Más antiguas'], ['paciente_asc', 'Paciente (A–Z)'], ['codigo_asc', 'Código']];

const PLURAL: Record<EstadoNota, string> = { borrador: 'Borradores', finalizado: 'Firmadas', anulado: 'Anuladas' };

interface Props { f: FiltrosNotas; op: OpcionesNotas; d: PaginaNotas | undefined; q: string; setQ: (x: string) => void; poner: PonerNotas; quitar: () => void }
export function FiltrosNotasBar({ f, op, d, q, setQ, poner, quitar }: Props) {
  const [abierto, setAbierto] = useState(false);
  const per = periodosNotas(), activo = per.find(([, , de, ha]) => f.desde === de && f.hasta === ha)?.[0];
  const med = op.medicos.find((m) => m.id === f.medico);
  const fichas: [string, string, () => void][] = [];
  if (f.desde || f.hasta) fichas.push([activo ? per.find((x) => x[0] === activo)![1] : `${f.desde ? fecha(f.desde) : '…'} → ${f.hasta ? fecha(f.hasta) : '…'}`, 'calendar', () => poner({ desde: '', hasta: '' })]);
  if (med) fichas.push([med.nombre, 'stethoscope', () => poner({ medico: 0 })]);
  if (f.adj) fichas.push(['Solo con estudios', 'paperclip', () => poner({ adj: false })]);
  if (f.origen) fichas.push([f.origen === 'consulta' ? 'De consultas' : 'De evaluaciones', 'git-branch', () => poner({ origen: '' })]);
  if (f.orden !== 'fecha_desc') fichas.push([ORDENES.find((o) => o[0] === f.orden)![1], 'arrow-up-down', () => poner({ orden: 'fecha_desc' })]);
  const masN = [f.medico, f.adj, f.origen, f.orden !== 'fecha_desc'].filter(Boolean).length + (f.desde && !activo ? 1 : 0);
  const chip = <T extends string>(campo: 'estado' | 'evol', v: '' | T, t: string, n: number | undefined, color?: string, ico?: string) => (
    <button key={v || 'todas'} type="button" className={`nt-fil__chip${f[campo] === v ? ' is-on' : ''}`} aria-pressed={f[campo] === v} style={color ? { ['--k' as string]: color } : undefined}
      onClick={() => poner({ [campo]: v } as Partial<FiltrosNotas>)}>{ico && <Icono n={ico} />} {t}{n != null && <b className="nt-fil__cnt">{nf(n)}</b>}</button>);
  return (
    <section className="ck-card nt-fil" role="search">
      <div className="nt-fil__fila">
        <div className="ck-search nt-fil__q"><Icono n="search" /><input id="ntBuscar" type="search" className="ck-input" value={q} onChange={(e) => setQ(e.target.value)}
          placeholder="Paciente, cédula, código de nota o de evaluación, médico…" autoComplete="off" aria-label="Buscar notas" /><span className="ck-kbd">/</span></div>
        <div className="nt-fil__per" role="group" aria-label="Fechas rápidas">
          {per.map(([k, t, de, ha]) => <button key={k} type="button" className={`nt-fil__chip${activo === k ? ' is-on' : ''}`} aria-pressed={activo === k}
            onClick={() => poner(activo === k ? { desde: '', hasta: '' } : { desde: de, hasta: ha })}><Icono n={k === 'hoy' ? 'sun' : 'calendar-range'} /> {t}</button>)}
        </div>
        <Boton variante={abierto ? 'soft' : 'ghost'} icono="sliders-horizontal" aria-expanded={abierto} aria-controls="ntFilMas" onClick={() => setAbierto(!abierto)}>
          Más filtros{masN > 0 && <span className="nt-fil__n">{masN}</span>}</Boton>
      </div>
      <div className="nt-fil__fila" role="group" aria-label="Estado de la nota">
        <span className="nt-fil__lbl">Estado</span>
        {chip<EstadoNota>('estado', '', 'Todas', d?.conteo.todos)}
        {(Object.keys(ESTADOS_NOTA) as EstadoNota[]).map((k) => chip('estado', k, PLURAL[k], d?.conteo[k], ESTADOS_NOTA[k].color, ESTADOS_NOTA[k].ico))}
      </div>
      <div className="nt-fil__fila" role="group" aria-label="Evolución clínica">
        <span className="nt-fil__lbl">Evolución</span>
        {chip<EvolNota>('evol', '', 'Todas', undefined)}
        {(Object.keys(EVOLUCIONES) as EvolNota[]).map((k) => chip('evol', k, EVOLUCIONES[k].t, d?.conteo_evol[k], EVOLUCIONES[k].color, EVOLUCIONES[k].ico))}
      </div>
      <div id="ntFilMas" className={`nt-fil__mas${abierto ? ' is-open' : ''}`} hidden={!abierto}>
        <label className="ck-field"><span className="ck-label">Desde</span><input type="date" className="ck-input" value={f.desde} max={f.hasta || undefined} onChange={(e) => poner({ desde: e.target.value })} /></label>
        <label className="ck-field"><span className="ck-label">Hasta</span><input type="date" className="ck-input" value={f.hasta} min={f.desde || undefined} onChange={(e) => poner({ hasta: e.target.value })} /></label>
        <label className="ck-field"><span className="ck-label">Médico firmante</span>
          <select className="ck-select" value={f.medico || ''} onChange={(e) => poner({ medico: Number(e.target.value) || 0 })}>
            <option value="">Todos los médicos</option>{op.medicos.map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}</select></label>
        <label className="ck-field"><span className="ck-label">Ordenar por</span>
          <select className="ck-select" value={f.orden} onChange={(e) => poner({ orden: e.target.value as FiltrosNotas['orden'] })}>
            {ORDENES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>
        <label className="ck-field"><span className="ck-label">Origen</span>
          <select className="ck-select" value={f.origen} onChange={(e) => poner({ origen: e.target.value as FiltrosNotas['origen'] })}>
            <option value="">Evaluaciones y consultas</option><option value="evaluacion">Evaluación médica</option><option value="consulta">Consulta de Historia clínica</option></select></label>
        <label className="ck-check-all nt-fil__check"><input type="checkbox" className="ck-chk" checked={f.adj} onChange={(e) => poner({ adj: e.target.checked })} /> <span>Solo con estudios (análisis o imágenes)</span></label>
      </div>
      {(fichas.length > 0 || f.q) && <div className="nt-fil__activos" aria-label="Filtros aplicados">
        {f.q && <button type="button" className="nt-fil__ficha" onClick={() => setQ('')}><Icono n="search" /> «{f.q}» <Icono n="x" /></button>}
        {fichas.map(([t, ic, fn]) => <button key={t} type="button" className="nt-fil__ficha" onClick={fn} aria-label={`Quitar filtro ${t}`}><Icono n={ic} /> {t} <Icono n="x" /></button>)}
        <button type="button" className="nt-fil__limpiar" onClick={quitar}>Limpiar todo</button>
      </div>}
    </section>
  );
}
