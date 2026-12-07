import { useEffect, useRef, useState } from 'react';
import type { ConteoChips, FiltrosPacientes, OpcionesPacientes } from '@ecovita/shared';
import { Icono, nf } from '@/kit';
import { FILTROS_INICIO } from './api';

/**
 * Filtros (pacientes.php › 3): buscador (nombre, cédula, teléfono, correo, código o expediente; atajo «/»), filtros
 * inteligentes con su conteo, sexo, edad, seguro, empresa, alta desde/hasta, orden y fechas rápidas. Se aplican a la
 * tabla, al CSV y a las acciones masivas. Debajo, los filtros activos y «Limpiar filtros».
 */
const CHIPS: [string, string, string, string][] = [
  ['', 'Todos', '', 'todos'], ['nuevos', 'Nuevos (30 días)', 'sparkles', ''], ['sin_hc', 'Sin historia clínica', 'clipboard-x', ''], ['con_hc', 'Con historia clínica', 'clipboard-check', ''],
  ['incompletos', 'Incompletos', 'circle-dashed', 'warn'], ['saldo', 'Con saldo', 'wallet', 'danger'], ['estudio', 'Estudio pendiente', 'microscope', 'warn'],
  ['cert', 'Certificado vigente', 'scroll-text', ''], ['receta', 'Receta activa', 'pill', ''],
];
const EDADES: [string, string][] = [['0-12', '0–12 (niñez)'], ['13-17', '13–17'], ['18-29', '18–29'], ['30-44', '30–44'], ['45-59', '45–59'], ['60+', '60 o más'], ['nd', 'Sin fecha de nacimiento']];
const ORDENES: [string, string][] = [['recientes', 'Más recientes'], ['antiguos', 'Más antiguos'], ['apellido', 'Apellido (A–Z)'], ['edad_asc', 'Edad (menor a mayor)'], ['edad_desc', 'Edad (mayor a menor)'], ['completitud_asc', 'Expediente menos completo']];
const SEXO: Record<string, string> = { F: 'Femenino', M: 'Masculino', Otro: 'Otro' };

const ymd = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
function rango(r: string): [string, string] {
  const h = new Date();
  if (r === 'hoy') return [ymd(h), ymd(h)];
  if (r === '7d') return [ymd(new Date(h.getTime() - 6 * 86400000)), ymd(h)];
  if (r === 'mes') return [ymd(new Date(h.getFullYear(), h.getMonth(), 1)), ymd(h)];
  return [ymd(new Date(h.getFullYear(), h.getMonth() - 1, 1)), ymd(new Date(h.getFullYear(), h.getMonth(), 0))];
}

interface Props {
  f: FiltrosPacientes;
  poner: (cambios: Partial<FiltrosPacientes>) => void;
  conteo: ConteoChips | undefined;
  op: OpcionesPacientes | undefined;
}

export function Filtros({ f, poner, conteo, op }: Props) {
  const [q, setQ] = useState(f.q);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => setQ(f.q), [f.q]);
  useEffect(() => {
    if (q.trim() === f.q) return;
    const t = window.setTimeout(() => poner({ q: q.trim() }), 280);
    return () => window.clearTimeout(t);
  }, [q, f.q, poner]);
  useEffect(() => {
    const al = (e: KeyboardEvent) => {
      if (e.key === '/' && !/input|textarea|select/i.test((document.activeElement as HTMLElement | null)?.tagName ?? '')) (e.preventDefault(), ref.current?.focus());
    };
    document.addEventListener('keydown', al);
    return () => document.removeEventListener('keydown', al);
  }, []);
  const activos: [string, () => void][] = [];
  if (f.q) activos.push([`«${f.q}»`, () => poner({ q: '' })]);
  if (f.chip) activos.push([CHIPS.find((c) => c[0] === f.chip)?.[1] ?? f.chip, () => poner({ chip: '' })]);
  if (f.sexo) activos.push([SEXO[f.sexo] ?? f.sexo, () => poner({ sexo: '' })]);
  if (f.edad) activos.push([`Edad ${EDADES.find((e) => e[0] === f.edad)?.[1] ?? f.edad}`, () => poner({ edad: '' })]);
  if (f.seguro) activos.push([f.seguro === '__none' ? 'Sin seguro' : f.seguro, () => poner({ seguro: '' })]);
  if (f.empresa) activos.push([op?.empresas.find((e) => e.id === f.empresa)?.nombre ?? 'Empresa', () => poner({ empresa: 0 })]);
  if (f.desde || f.hasta) activos.push([`Alta ${f.desde || '…'} – ${f.hasta || '…'}`, () => poner({ desde: '', hasta: '' })]);

  return (
    <div className="ck-card eco-pac-filtros">
      <label className="ck-search eco-pac-buscar">
        <Icono n="search" />
        <input ref={ref} type="search" className="ck-input" autoComplete="off" placeholder="Buscar paciente…" title="Nombre, cédula, teléfono, correo, código o expediente" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar pacientes" />
        <span className="ck-kbd">/</span>
      </label>
      <div className="ck-chips eco-pac-chips" role="group" aria-label="Filtros inteligentes">
        {CHIPS.map(([v, t, i, tono]) => (
          <button key={v} type="button" className={`ck-chip${f.chip === v ? ' is-active' : ''}${tono === 'warn' ? ' is-warn' : tono === 'danger' ? ' is-danger' : ''}`} aria-pressed={f.chip === v} onClick={() => poner({ chip: v as FiltrosPacientes['chip'] })}>
            {i && <Icono n={i} />} {t} <b>{conteo ? nf(conteo[(v || 'todos') as keyof ConteoChips]) : '·'}</b>
          </button>
        ))}
      </div>
      <div className="eco-pac-filtros__grid">
        <label className="ck-field"><span className="ck-label">Sexo</span>
          <select className="ck-select" value={f.sexo} onChange={(e) => poner({ sexo: e.target.value as FiltrosPacientes['sexo'] })}>
            <option value="">Todos</option><option value="F">Femenino</option><option value="M">Masculino</option><option value="Otro">Otro</option>
          </select></label>
        <label className="ck-field"><span className="ck-label">Edad</span>
          <select className="ck-select" value={f.edad} onChange={(e) => poner({ edad: e.target.value as FiltrosPacientes['edad'] })}>
            <option value="">Todas</option>{EDADES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
          </select></label>
        <label className="ck-field"><span className="ck-label">Seguro médico</span>
          <select className="ck-select" value={f.seguro} onChange={(e) => poner({ seguro: e.target.value })}>
            <option value="">Todos</option><option value="__none">Sin seguro registrado</option>{op?.seguros.map((s) => <option key={s} value={s}>{s}</option>)}
          </select></label>
        {!!op?.empresas.length && (
          <label className="ck-field"><span className="ck-label">Empresa</span>
            <select className="ck-select" value={f.empresa} onChange={(e) => poner({ empresa: Number(e.target.value) })}>
              <option value={0}>Todas</option>{op.empresas.map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}
            </select></label>
        )}
        <label className="ck-field"><span className="ck-label">Alta desde</span><input type="date" className="ck-input" value={f.desde} onChange={(e) => poner({ desde: e.target.value })} /></label>
        <label className="ck-field"><span className="ck-label">Alta hasta</span><input type="date" className="ck-input" value={f.hasta} onChange={(e) => poner({ hasta: e.target.value })} /></label>
        <label className="ck-field"><span className="ck-label">Ordenar por</span>
          <select className="ck-select" value={f.orden} onChange={(e) => poner({ orden: e.target.value as FiltrosPacientes['orden'] })}>
            {ORDENES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
          </select></label>
      </div>
      <div className="eco-pac-filtros__pie">
        <div className="eco-pac-rapidas" role="group" aria-label="Fechas rápidas">
          <span>Alta:</span>
          {([['hoy', 'Hoy'], ['7d', '7 días'], ['mes', 'Este mes'], ['mes_ant', 'Mes pasado']] as const).map(([r, t]) => (
            <button key={r} type="button" onClick={() => { const [d, h] = rango(r); poner({ desde: d, hasta: h }); }}>{t}</button>
          ))}
        </div>
        <div className="eco-pac-activos" aria-live="polite">
          {activos.map(([t, quitar]) => <button key={t} type="button" className="eco-pac-activo" onClick={quitar} title="Quitar este filtro">{t} <Icono n="x" /></button>)}
        </div>
        {activos.length > 0 && <button type="button" className="ck-btn ck-btn--ghost ck-btn--sm" onClick={() => poner({ ...FILTROS_INICIO, orden: f.orden })}><Icono n="rotate-ccw" /> Limpiar filtros</button>}
      </div>
    </div>
  );
}
