import { useEffect, useState } from 'react';
import type { OpcionesDlBandeja } from '@ecovita/shared';
import { Boton, Buscador, Fecha, Icono, Seleccion, Tarjeta } from '@/kit';
import type { FiltrosDl } from './api';
import { dmy } from './util';

/**
 * Filtros de Médico-legales: búsqueda («/» y 320 ms), chips que se quitan, atajos cuando no hay filtros y el panel de
 * filtros (tipo, estudio, médico, fechas, firmante, rangos rápidos, orden y por página). El estado lo eligen las pestañas.
 */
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
  const tipoN = op.plantillasFiltro.find((t) => String(t.id) === f.tipo)?.nombre ?? f.tipo;
  const medN = op.medicos.find((m) => String(m.id) === f.medico)?.nombre ?? f.medico;
  const chips: [string, string, string, Partial<FiltrosDl>][] = [];
  if (f.tipo) chips.push(['tipo', 'file-text', tipoN, { tipo: '' }]);
  if (f.proc) chips.push(['proc', 'stethoscope', f.proc === '__ninguno__' ? 'Sin procedimiento' : f.proc === '__con__' ? 'Con procedimiento' : f.proc, { proc: '' }]);
  if (f.medico) chips.push(['medico', 'user-round', medN, { medico: '' }]);
  if (f.desde || f.hasta) chips.push(['fechas', 'calendar-days', `${f.desde ? dmy(f.desde) : '…'} – ${f.hasta ? dmy(f.hasta) : 'hoy'}`, { desde: '', hasta: '' }]);
  if (f.firmante) chips.push(['firmante', 'users', 'Representante o tutor', { firmante: '' }]);
  if (f.modo) chips.push(['modo', 'tablet', 'Firmado en modo paciente', { modo: '' }]);
  const sel = (k: keyof FiltrosDl) => ({ valor: f[k], onCambiar: (v: string) => poner({ [k]: v }) });
  const CHIP = 'inline-flex min-h-8 flex-none items-center gap-1 rounded-full px-3 text-xs font-semibold whitespace-nowrap [&>svg]:size-3.5';
  return (
    <Tarjeta como="section" libre clase="flex flex-col gap-4 p-4" role="search" aria-label="Buscar y filtrar documentos">
      <div className="flex flex-wrap items-center gap-2">
        <Buscador id="dlgQ" valor={q} onCambiar={setQ} tecla="/" etiqueta="Buscar documentos" clase="min-w-0 grow basis-72 max-sm:basis-full" placeholder="Paciente, cédula, DL-2026-…, estudio o médico" />
        <div className="flex min-w-0 grow basis-48 gap-2 overflow-x-auto py-1" aria-live="polite">
          {chips.length ? chips.map(([k, ico, t, c]) => <span key={k} className={`${CHIP} border border-primary/22 bg-primary/9 pr-1 text-primary dark:text-primary-claro`}><Icono n={ico} />{t}
            <button type="button" className="grid size-6 place-items-center rounded-full hover:bg-primary/18 focus-visible:bg-primary/18 [&>svg]:size-3.5" aria-label="Quitar filtro" onClick={() => poner(c)}><Icono n="x" /></button></span>)
            : SUG.map(([k, ico, t, c]) => <button key={k} type="button" className={`${CHIP} border border-dashed border-border text-muted-foreground hover:border-solid hover:border-primary/40 hover:text-primary`} onClick={() => poner(c)}><Icono n={ico} />{t}</button>)}
        </div>
        <Boton variante="ghost" tamano="sm" icono="sliders-horizontal" className="ml-auto max-sm:ml-0" aria-expanded={abierto} onClick={() => setAbierto(!abierto)}>
          Filtros {chips.length > 0 && <span className="inline-grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1 text-xs font-extrabold text-primary-foreground">{chips.length}</span>}</Boton>
      </div>
      {abierto && <div className="flex flex-col gap-4 border-t border-dashed border-border pt-4">
        <div className="grid grid-cols-filtros-dl gap-2">
          <Seleccion etiqueta="Tipo de documento" {...sel('tipo')} opciones={[{ valor: '', etiqueta: 'Todos los tipos' }, ...op.plantillasFiltro.map((t) => ({ valor: String(t.id), etiqueta: t.nombre }))]} />
          <Seleccion etiqueta="Procedimiento / estudio" {...sel('proc')} opciones={[{ valor: '', etiqueta: 'Todos' }, { valor: '__ninguno__', etiqueta: 'Sin procedimiento' },
            ...(f.proc === '__con__' ? [{ valor: '__con__', etiqueta: 'Con procedimiento' }] : []), ...op.procUsados.map((p) => ({ valor: p, etiqueta: p }))]} />
          <Seleccion etiqueta="Médico que realiza" {...sel('medico')} opciones={[{ valor: '', etiqueta: 'Todos los médicos' }, ...op.medicos.map((m) => ({ valor: String(m.id), etiqueta: m.nombre }))]} />
          <Fecha etiqueta="Desde" valor={f.desde} max={f.hasta || undefined} onCambiar={(v) => poner({ desde: v })} />
          <Fecha etiqueta="Hasta" valor={f.hasta} min={f.desde || undefined} onCambiar={(v) => poner({ hasta: v })} />
          <Seleccion etiqueta="Quién firmó" {...sel('firmante')} opciones={[{ valor: '', etiqueta: 'Cualquiera' }, { valor: 'representante', etiqueta: 'Representante o tutor' }]} />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex min-w-0 grow basis-64 gap-2 overflow-x-auto py-1" role="group" aria-label="Rangos rápidos">
            {RANGOS.map(([k, t]) => <button key={k} type="button" className="min-h-8 flex-none rounded-full border border-border bg-muted px-3 text-xs font-semibold whitespace-nowrap text-muted-foreground hover:border-primary/40 hover:text-primary" onClick={() => poner(rango(k!))}>{t}</button>)}</div>
          <Seleccion aria-label="Orden" className="w-auto" {...sel('orden')} opciones={[{ valor: 'fecha_desc', etiqueta: 'Más recientes' }, { valor: 'fecha_asc', etiqueta: 'Más antiguos' },
            { valor: 'paciente_asc', etiqueta: 'Paciente (A–Z)' }, { valor: 'tipo_asc', etiqueta: 'Tipo de documento' }]} />
          <Seleccion aria-label="Por página" className="w-auto" {...sel('per')} opciones={['10', '20', '50'].map((v) => ({ valor: v, etiqueta: `${v} por página` }))} />
          <Boton variante="ghost" tamano="sm" icono="filter-x" onClick={() => { setQ(''); poner(LIMPIO); }}>Quitar filtros</Boton>
        </div>
      </div>}
    </Tarjeta>
  );
}
