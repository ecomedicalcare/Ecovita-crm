import { useState } from 'react';
import type { EvolNota, FiltrosNotas, OpcionesNotas } from '@ecovita/shared';
import { Alternar, BarraLista, Boton, Buscador, Fecha, Rotulo, Seleccion, fecha } from '@/kit';
import { Casilla, Chip } from '@/components/ecognia/Chips';
import { Conteo } from '@/components/ecognia/Insignias';
import { cn } from '@/lib/utils';
import { EVOL } from './util';

/**
 * Filtros de la lista (el mismo orden de Evaluación médica): búsqueda («/»), períodos de un toque y «Más filtros»
 * (evolución, origen, médico, fechas, orden y solo con estudios). El estado va en las pestañas. Se aplican a la tabla, al
 * CSV y a las acciones de todo el filtro; lo aplicado queda como fichas que se quitan.
 */
export type PonerNotas = (c: Partial<FiltrosNotas>) => void;
type Ficha = [texto: string, quitar: () => void];
const TODOS = '_todos';
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function periodosNotas(): [string, string, string, string][] {
  const h = new Date(), hoy = iso(h), sem = new Date(h); sem.setDate(h.getDate() - 6);
  const ini = new Date(h.getFullYear(), h.getMonth(), 1), antI = new Date(h.getFullYear(), h.getMonth() - 1, 1), antF = new Date(h.getFullYear(), h.getMonth(), 0);
  return [['hoy', 'Hoy', hoy, hoy], ['7d', '7 días', iso(sem), hoy], ['mes', 'Este mes', iso(ini), hoy], ['mes_ant', 'Mes pasado', iso(antI), iso(antF)]];
}
const ORDENES: { valor: FiltrosNotas['orden']; etiqueta: string }[] = [{ valor: 'fecha_desc', etiqueta: 'Más recientes' }, { valor: 'fecha_asc', etiqueta: 'Más antiguas' },
  { valor: 'paciente_asc', etiqueta: 'Paciente (A a Z)' }, { valor: 'codigo_asc', etiqueta: 'Código' }];

interface Props { f: FiltrosNotas; op: OpcionesNotas; conteo?: Record<EvolNota, number>; q: string; setQ: (x: string) => void; poner: PonerNotas; quitar: () => void }
export function FiltrosNotasBar({ f, op, conteo, q, setQ, poner, quitar }: Props) {
  const [abierto, setAbierto] = useState(false);
  const per = periodosNotas(), activo = per.find(([, , de, ha]) => f.desde === de && f.hasta === ha)?.[0];
  const med = op.medicos.find((m) => m.id === f.medico), aMano = !!(f.desde || f.hasta) && !activo;
  const fichas: Ficha[] = [];
  if (f.q) fichas.push([`«${f.q}»`, () => setQ('')]);
  // El período de un toque ya se ve encendido en su botón; aquí solo sale el elegido a mano
  if (aMano) fichas.push([`${f.desde ? fecha(f.desde) : '…'} a ${f.hasta ? fecha(f.hasta) : '…'}`, () => poner({ desde: '', hasta: '' })]);
  if (f.evol) fichas.push([`Evolución: ${EVOL[f.evol][0].toLowerCase()}`, () => poner({ evol: '' })]);
  if (med) fichas.push([med.nombre, () => poner({ medico: 0 })]);
  if (f.origen) fichas.push([f.origen === 'consulta' ? 'De consultas' : 'De evaluaciones', () => poner({ origen: '' })]);
  if (f.adj) fichas.push(['Solo con estudios', () => poner({ adj: false })]);
  if (f.orden !== 'fecha_desc') fichas.push([`Orden: ${ORDENES.find((o) => o.valor === f.orden)!.etiqueta.toLowerCase()}`, () => poner({ orden: 'fecha_desc' })]);
  const masN = [f.evol, f.medico, f.adj, f.origen, f.orden !== 'fecha_desc', aMano].filter(Boolean).length;
  return (
    <>
      <BarraLista clase="print:hidden">
        <Buscador id="ntBuscar" tecla="/" valor={q} onCambiar={setQ} placeholder="Paciente, cédula, código o médico…" etiqueta="Buscar notas" />
        <div className="flex flex-wrap gap-2" role="group" aria-label="Período">
          {per.map(([k, t, de, ha]) => <Chip key={k} seleccionado={activo === k} className="pointer-coarse:h-12"
            onClick={() => poner(activo === k ? { desde: '', hasta: '' } : { desde: de, hasta: ha })}>{t}</Chip>)}
        </div>
        <Boton variante="ghost" icono="sliders-horizontal" aria-expanded={abierto} aria-controls="ntFilMas" onClick={() => setAbierto(!abierto)}>
          Más filtros{masN > 0 && <Conteo tono="acento">{masN}</Conteo>}</Boton>
      </BarraLista>
      <div id="ntFilMas" className={cn('grid-cols-1 gap-4 p-4 print:hidden sm:grid-cols-2 lg:grid-cols-3', abierto ? 'grid' : 'hidden')}>
        <Seleccion etiqueta="Evolución clínica" valor={f.evol || TODOS} onCambiar={(v) => poner({ evol: v === TODOS ? '' : v as EvolNota })}
          opciones={[{ valor: TODOS, etiqueta: 'Todas' }, ...(Object.keys(EVOL) as EvolNota[]).map((k) => ({ valor: k, etiqueta: conteo ? `${EVOL[k][0]} (${conteo[k]})` : EVOL[k][0] }))]} />
        <Seleccion etiqueta="Médico que firma" valor={f.medico ? String(f.medico) : TODOS} onCambiar={(v) => poner({ medico: v === TODOS ? 0 : Number(v) || 0 })}
          opciones={[{ valor: TODOS, etiqueta: 'Todos los médicos' }, ...op.medicos.map((m) => ({ valor: String(m.id), etiqueta: m.nombre }))]} />
        <Seleccion etiqueta="Ordenar por" valor={f.orden} onCambiar={(v) => poner({ orden: v as FiltrosNotas['orden'] })} opciones={ORDENES} />
        <Fecha etiqueta="Desde" valor={f.desde} max={f.hasta || undefined} onCambiar={(v) => poner({ desde: v })} />
        <Fecha etiqueta="Hasta" valor={f.hasta} min={f.desde || undefined} onCambiar={(v) => poner({ hasta: v })} />
        <div className="flex min-w-0 flex-col items-start gap-1.5"><Rotulo>Origen</Rotulo>
          <Alternar etiqueta="Origen" valor={f.origen} onCambiar={(v) => poner({ origen: v as FiltrosNotas['origen'] })}
            opciones={[{ valor: '', etiqueta: 'Todos' }, { valor: 'evaluacion', etiqueta: 'Evaluación' }, { valor: 'consulta', etiqueta: 'Consulta' }]} /></div>
        <Casilla className="pointer-coarse:items-center pointer-coarse:[&_label]:min-h-12" etiqueta="Solo con análisis o imágenes" checked={f.adj} onCheckedChange={(x) => poner({ adj: x === true })} />
      </div>
      {(fichas.length > 0 || activo) && <div className={cn('flex flex-wrap items-center gap-2 px-4 pb-4 print:hidden', !abierto && 'pt-4')} role="group" aria-label="Filtros aplicados">
        {fichas.map(([t, fn]) => <Chip key={t} onQuitar={fn}>{t}</Chip>)}
        <Boton variante="ghost" tamano="sm" icono="filter-x" onClick={quitar}>Limpiar todo</Boton>
      </div>}
    </>
  );
}
