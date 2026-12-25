import { useState } from 'react';
import { MODALIDADES_PACS, MODALIDAD_PACS, type FiltrosPacs, type OpcionesPacs } from '@ecovita/shared';
import { Boton, Fecha, Icono, Interruptor, Seleccion, fecha } from '@/kit';
import { Chip } from '@/components/ecognia/Chips';
import { cn } from '@/lib/utils';
import { PUNTO_MOD } from '../comun/clases';
import { nombreMed, sigla } from '../comun/piezas';

/**
 * Filtros de la lista: búsqueda («/» la enfoca), modalidad en fichas de un toque (la sigla neutra con su punto de color),
 * «Urgentes» a la vista y «Filtros» (con el número de filtros puestos) que abre radiólogo, vigencia del informe y fechas.
 * Lo aplicado queda a la vista como fichas que se quitan.
 */
export type PonerPacs = (c: Partial<Record<keyof FiltrosPacs | 'p', string | number | boolean>>) => void;
const VIG: [string, string][] = [['vigente', 'Informe vigente'], ['por_vencer', 'Vence en 30 días'], ['vencido', 'Informe vencido'], ['sin_informe', 'Sin informe firmado']];
const TODOS = 'todos';

export function FiltrosPacsUI({ f, op, q, setQ, poner, quitar }: { f: FiltrosPacs; op: OpcionesPacs; q: string; setQ: (x: string) => void; poner: PonerPacs; quitar: () => void }) {
  const [abierto, setAbierto] = useState(false);
  const med = op.medicos.find((m) => m.id === f.medico);
  const fichas: [string, () => void][] = [];
  if (f.q) fichas.push([`«${f.q}»`, () => setQ('')]);
  if (f.desde || f.hasta) fichas.push([`${f.desde ? fecha(f.desde) : '…'} → ${f.hasta ? fecha(f.hasta) : '…'}`, () => poner({ desde: '', hasta: '' })]);
  if (med) fichas.push([nombreMed(`${med.nombre} ${med.apellido}`, med.sexo), () => poner({ medico: 0 })]);
  if (f.vigencia) fichas.push([VIG.find(([k]) => k === f.vigencia)?.[1] ?? f.vigencia, () => poner({ vigencia: '' })]);
  const masN = [f.medico, f.vigencia, f.desde || f.hasta].filter(Boolean).length;
  return (
    <section className="ck-card grid gap-4 p-4" role="search" aria-label="Filtros de estudios">
      <div className="flex flex-wrap items-center gap-2">
        <div className="ck-search min-w-0 flex-1 basis-60">
          <Icono n="search" />
          <input id="pxBuscar" type="search" className="ck-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar estudio…"
            title="Paciente, cédula, número o tipo de estudio" autoComplete="off" aria-label="Buscar por paciente, cédula, número o tipo de estudio" />
          <span className="ck-kbd">/</span>
        </div>
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Modalidad">
          {MODALIDADES_PACS.map((m) => {
            const on = f.modalidad === m;
            return (
              <Chip key={m} className="pointer-coarse:min-h-12" seleccionado={on} title={MODALIDAD_PACS[m].l} onClick={() => poner({ modalidad: on ? '' : m })}>
                <span className="inline-flex items-center gap-2"><span className={cn('size-2 rounded-full', PUNTO_MOD[m])} aria-hidden="true" />{sigla(m)}</span>
              </Chip>
            );
          })}
        </div>
        <span title="Solo estudios urgentes"><Interruptor checked={f.urgente} onChange={(e) => poner({ urgente: e.target.checked })} etiqueta="Urgentes" /></span>
        <span title="Solo hallazgos críticos firmados que todavía no se han avisado al médico"><Interruptor checked={!!f.critico} onChange={(e) => poner({ critico: e.target.checked })} etiqueta="Críticos sin avisar" /></span>
        <Boton variante={masN ? 'soft' : 'ghost'} icono="sliders-horizontal" aria-expanded={abierto} aria-controls="pxFilMas" onClick={() => setAbierto(!abierto)}
          title={abierto ? 'Ocultar filtros' : 'Más filtros: radiólogo, vigencia y fechas'}>
          Filtros{masN > 0 && <span className="ml-2 inline-grid h-4 min-w-4 place-items-center rounded-full bg-primary bg-degradado px-1 text-2xs font-bold text-primary-foreground">{masN}</span>}
        </Boton>
      </div>
      {abierto && (
        <div id="pxFilMas" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Seleccion etiqueta="Radiólogo o médico que interpreta" valor={f.medico ? String(f.medico) : TODOS} onCambiar={(v) => poner({ medico: v === TODOS ? 0 : Number(v) })}
            opciones={[{ valor: TODOS, etiqueta: 'Todos' }, ...op.medicos.map((m) => ({ valor: String(m.id), etiqueta: nombreMed(`${m.nombre} ${m.apellido}`, m.sexo) }))]} />
          <Seleccion etiqueta="Vigencia del informe" valor={f.vigencia || TODOS} onCambiar={(v) => poner({ vigencia: v === TODOS ? '' : v })}
            opciones={[{ valor: TODOS, etiqueta: 'Cualquiera' }, ...VIG.map(([valor, etiqueta]) => ({ valor, etiqueta }))]} />
          <Fecha etiqueta="Solicitado desde" valor={f.desde} max={f.hasta || undefined} onCambiar={(v) => poner({ desde: v })} />
          <Fecha etiqueta="Hasta" valor={f.hasta} min={f.desde || undefined} onCambiar={(v) => poner({ hasta: v })} />
        </div>
      )}
      {fichas.length > 0 && (
        <div className="flex flex-wrap items-center gap-2" aria-label="Filtros aplicados">
          {fichas.map(([t, fn]) => <Chip key={t} onQuitar={fn}>{t}</Chip>)}
          <Boton variante="ghost" tamano="sm" onClick={quitar}>Limpiar todo</Boton>
        </div>
      )}
    </section>
  );
}
