import { useEffect, useRef, useState } from 'react';
import type { ConteoChips, FiltrosPacientes, OpcionesPacientes } from '@ecovita/shared';
import { Boton, Buscador, Fecha, Seleccion, Tarjeta } from '@/kit';
import { Chip } from '@/components/ecognia/Chips';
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

  const opc = (xs: [string, string][]) => xs.map(([valor, etiqueta]) => ({ valor, etiqueta }));
  return (
    <Tarjeta clase="gap-4 p-4 sm:p-5">
      <Buscador refEntrada={ref} valor={q} onCambiar={setQ} placeholder="Buscar paciente…" etiqueta="Buscar pacientes" tecla="/"
        titulo="Nombre, cédula, teléfono, correo, código o expediente" clase="w-full flex-none" />
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filtros inteligentes">
        {CHIPS.map(([v, t, i]) => (
          <Chip key={v} icono={i || undefined} seleccionado={f.chip === v} aria-pressed={f.chip === v} contador={conteo ? conteo[(v || 'todos') as keyof ConteoChips] : null}
            onClick={() => poner({ chip: v as FiltrosPacientes['chip'] })}>{t}</Chip>
        ))}
      </div>
      <div className="grid grid-cols-auto-filtro gap-4">
        <Seleccion etiqueta="Sexo" valor={f.sexo} onCambiar={(v) => poner({ sexo: v as FiltrosPacientes['sexo'] })} opciones={opc([['', 'Todos'], ['F', 'Femenino'], ['M', 'Masculino'], ['Otro', 'Otro']])} />
        <Seleccion etiqueta="Edad" valor={f.edad} onCambiar={(v) => poner({ edad: v as FiltrosPacientes['edad'] })} opciones={opc([['', 'Todas'], ...EDADES])} />
        <Seleccion etiqueta="Seguro médico" valor={f.seguro} onCambiar={(v) => poner({ seguro: v })}
          opciones={opc([['', 'Todos'], ['__none', 'Sin seguro registrado'], ...(op?.seguros ?? []).map((x): [string, string] => [x, x])])} />
        {/* Mientras llegan las opciones ya ocupa su lugar: antes aparecía después y empujaba la lista (SKE-002) */}
        {(!op || !!op.empresas.length) && (
          <Seleccion etiqueta="Empresa" valor={String(f.empresa)} onCambiar={(v) => poner({ empresa: Number(v) })}
            opciones={opc([['0', 'Todas'], ...(op?.empresas ?? []).map((e): [string, string] => [String(e.id), e.nombre])])} />
        )}
        <Fecha etiqueta="Alta desde" valor={f.desde} onCambiar={(v) => poner({ desde: v })} max={f.hasta || undefined} />
        <Fecha etiqueta="Alta hasta" valor={f.hasta} onCambiar={(v) => poner({ hasta: v })} min={f.desde || undefined} />
        <Seleccion etiqueta="Ordenar por" valor={f.orden} onCambiar={(v) => poner({ orden: v as FiltrosPacientes['orden'] })} opciones={opc(ORDENES)} />
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <div className="inline-flex flex-wrap items-center gap-2 text-xs text-muted-foreground" role="group" aria-label="Fechas rápidas">
          <span>Alta:</span>
          {([['hoy', 'Hoy'], ['7d', '7 días'], ['mes', 'Este mes'], ['mes_ant', 'Mes pasado']] as const).map(([r, t]) => (
            (() => { const [d, h] = rango(r); const activo = f.desde === d && f.hasta === h;
              return <Chip key={r} seleccionado={activo} aria-pressed={activo} onClick={() => poner({ desde: d, hasta: h })}>{t}</Chip>; })()
          ))}
        </div>
        <div className="flex min-w-0 flex-1 flex-wrap gap-2" aria-live="polite">
          {activos.map(([t, quitar]) => <Chip key={t} onQuitar={quitar}>{t}</Chip>)}
        </div>
        {activos.length > 0 && <Boton variante="ghost" tamano="sm" icono="rotate-ccw" onClick={() => poner({ ...FILTROS_INICIO, orden: f.orden })}>Limpiar filtros</Boton>}
      </div>
    </Tarjeta>
  );
}
