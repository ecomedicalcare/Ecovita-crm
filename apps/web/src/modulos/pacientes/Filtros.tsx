import { useEffect, useState } from 'react';
import type { ConteoChips, FiltrosPacientes, OpcionesPacientes } from '@ecovita/shared';
import { Boton, Buscador, Fecha, Rotulo, Seleccion, Tarjeta, fecha } from '@/kit';
import { Chip } from '@/components/ecognia/Chips';
import { FILTROS_INICIO } from './api';

/**
 * Filtros de la lista: buscador (nombre, cédula, teléfono, correo, código o expediente; atajo «/»), filtros rápidos con
 * su conteo, sexo, edad, seguro, empresa, alta desde y hasta, orden y fechas rápidas. Se aplican a la tabla, al CSV y a
 * las acciones en lote. Debajo, lo que está filtrado y «Limpiar filtros».
 */
const CHIPS: [string, string, string?][] = [
  ['', 'Todos'], ['nuevos', 'Nuevos (30 días)', 'sparkles'], ['sin_hc', 'Sin historia clínica', 'clipboard-x'], ['con_hc', 'Con historia clínica', 'clipboard-check'],
  ['incompletos', 'Incompletos', 'circle-dashed'], ['saldo', 'Con saldo', 'wallet'], ['estudio', 'Estudio pendiente', 'microscope'],
  ['cert', 'Certificado vigente', 'scroll-text'], ['receta', 'Receta activa', 'pill'],
];
const EDADES: [string, string][] = [['0-12', '0–12 (niñez)'], ['13-17', '13–17'], ['18-29', '18–29'], ['30-44', '30–44'], ['45-59', '45–59'], ['60+', '60 o más'], ['nd', 'Sin fecha de nacimiento']];
const ORDENES: [string, string][] = [['recientes', 'Más recientes'], ['antiguos', 'Más antiguos'], ['apellido', 'Apellido (A–Z)'], ['edad_asc', 'Edad (menor a mayor)'], ['edad_desc', 'Edad (mayor a menor)'], ['completitud_asc', 'Expediente menos completo']];
const SEXO: Record<string, string> = { F: 'Femenino', M: 'Masculino', Otro: 'Otro' };

const RAPIDAS = [['hoy', 'Hoy'], ['7d', '7 días'], ['mes', 'Este mes'], ['mes_ant', 'Mes pasado']] as const;
const opciones = (l: [string, string][], todos: string) => [{ valor: '', etiqueta: todos }, ...l.map(([valor, etiqueta]) => ({ valor, etiqueta }))];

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
  useEffect(() => setQ(f.q), [f.q]);
  useEffect(() => {
    if (q.trim() === f.q) return;
    const t = window.setTimeout(() => poner({ q: q.trim() }), 280);
    return () => window.clearTimeout(t);
  }, [q, f.q, poner]);

  const activos: [string, () => void][] = [];
  if (f.q) activos.push([`«${f.q}»`, () => { setQ(''); poner({ q: '' }); }]);
  if (f.chip) activos.push([CHIPS.find((c) => c[0] === f.chip)?.[1] ?? f.chip, () => poner({ chip: '' })]);
  if (f.sexo) activos.push([SEXO[f.sexo] ?? f.sexo, () => poner({ sexo: '' })]);
  if (f.edad) activos.push([`Edad: ${EDADES.find((e) => e[0] === f.edad)?.[1] ?? f.edad}`, () => poner({ edad: '' })]);
  if (f.seguro) activos.push([f.seguro === '__none' ? 'Sin seguro' : f.seguro, () => poner({ seguro: '' })]);
  if (f.empresa) activos.push([op?.empresas.find((e) => e.id === f.empresa)?.nombre ?? 'Empresa', () => poner({ empresa: 0 })]);
  if (f.desde || f.hasta) activos.push([`Alta: ${f.desde ? fecha(f.desde) : '…'} – ${f.hasta ? fecha(f.hasta) : '…'}`, () => poner({ desde: '', hasta: '' })]);

  return (
    <Tarjeta como="div" clase="gap-4 p-4" role="search" aria-label="Buscar y filtrar pacientes">
      <Buscador clase="flex-none basis-auto" atajo valor={q} onCambiar={setQ} placeholder="Nombre, cédula, teléfono, correo o expediente" etiqueta="Buscar pacientes" />
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filtros rápidos">
        {CHIPS.map(([v, t, i]) => (
          <Chip key={v} icono={i} seleccionado={f.chip === v} contador={conteo?.[(v || 'todos') as keyof ConteoChips]} className="pointer-coarse:min-h-12"
            onClick={() => poner({ chip: v as FiltrosPacientes['chip'] })}>{t}</Chip>
        ))}
      </div>
      <div className="grid grid-cols-filtros-pac gap-4">
        <Seleccion etiqueta="Sexo" valor={f.sexo} onCambiar={(v) => poner({ sexo: v as FiltrosPacientes['sexo'] })} opciones={opciones(Object.entries(SEXO), 'Todos')} />
        <Seleccion etiqueta="Edad" valor={f.edad} onCambiar={(v) => poner({ edad: v as FiltrosPacientes['edad'] })} opciones={opciones(EDADES, 'Todas')} />
        <Seleccion etiqueta="Seguro médico" valor={f.seguro} onCambiar={(v) => poner({ seguro: v })}
          opciones={opciones([['__none', 'Sin seguro registrado'], ...(op?.seguros ?? []).map((s): [string, string] => [s, s])], 'Todos')} />
        {!!op?.empresas.length && (
          <Seleccion etiqueta="Empresa" valor={String(f.empresa)} onCambiar={(v) => poner({ empresa: Number(v) })}
            opciones={[{ valor: '0', etiqueta: 'Todas' }, ...op.empresas.map((e) => ({ valor: String(e.id), etiqueta: e.nombre }))]} />
        )}
        <Fecha etiqueta="Alta desde" placeholder="Cualquier día" valor={f.desde} max={f.hasta || undefined} onCambiar={(v) => poner({ desde: v })} />
        <Fecha etiqueta="Alta hasta" placeholder="Cualquier día" valor={f.hasta} min={f.desde || undefined} onCambiar={(v) => poner({ hasta: v })} />
        <Seleccion etiqueta="Ordenar por" valor={f.orden} onCambiar={(v) => poner({ orden: v as FiltrosPacientes['orden'] })} opciones={ORDENES.map(([valor, etiqueta]) => ({ valor, etiqueta }))} />
      </div>
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Fechas rápidas de alta">
        <Rotulo clase="text-muted-foreground">Fecha de alta:</Rotulo>
        {RAPIDAS.map(([r, t]) => {
          const [desde, hasta] = rango(r), puesto = f.desde === desde && f.hasta === hasta;
          return <Chip key={r} seleccionado={puesto} className="pointer-coarse:min-h-12" onClick={() => poner(puesto ? { desde: '', hasta: '' } : { desde, hasta })}>{t}</Chip>;
        })}
      </div>
      {activos.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4" aria-live="polite">
          <Rotulo clase="text-muted-foreground">Filtrado por:</Rotulo>
          {activos.map(([t, quitar]) => <Chip key={t} onQuitar={quitar}>{t}</Chip>)}
          <Boton tamano="sm" icono="rotate-ccw" onClick={() => { setQ(''); poner({ ...FILTROS_INICIO, orden: f.orden }); }}>Limpiar filtros</Boton>
        </div>
      )}
    </Tarjeta>
  );
}
