import { useState } from 'react';
import type { OpcionesEval } from '@ecovita/shared';
import { Alternar, BarraLista, Boton, Buscador, Fecha, Rotulo, Seleccion, fecha } from '@/kit';
import { Chip } from '@/components/ecognia/Chips';
import { Conteo } from '@/components/ecognia/Insignias';
import { cn } from '@/lib/utils';
import type { FiltrosEval } from './api';

/**
 * Filtros de la lista (rediseño pedido por Carlos): una barra con la búsqueda, atajos de período de un toque
 * (Hoy · 7 días · Este mes) y «Más filtros», que despliega médico, empresa, fechas, nota de evolución y consentimiento.
 * Lo que esté aplicado queda a la vista como fichas que se quitan con un toque; «Limpiar todo» lo quita todo.
 */
type Poner = (c: Partial<Record<'desde' | 'hasta' | 'medico' | 'empresa' | 'evolucion' | 'consentimiento', string | number>>) => void;
type Ficha = [texto: string, quitar: () => void];
/** «Todos» va como valor propio porque la lista desplegable no admite el valor vacío. */
const TODOS = '_todos';
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
function periodos(): [string, string, string, string][] {
  const h = new Date(), hoy = iso(h), sem = new Date(h); sem.setDate(h.getDate() - 6);
  return [['hoy', 'Hoy', hoy, hoy], ['7d', '7 días', iso(sem), hoy], ['mes', 'Este mes', iso(new Date(h.getFullYear(), h.getMonth(), 1)), hoy]];
}

export function FiltrosEval({ f, op, q, setQ, poner, quitar }: { f: FiltrosEval; op: OpcionesEval; q: string; setQ: (x: string) => void; poner: Poner; quitar: () => void }) {
  const [abierto, setAbierto] = useState(false);
  const per = periodos(), activo = per.find(([, , d, h]) => f.desde === d && f.hasta === h)?.[0];
  const med = op.medicos.find((m) => m.id === f.medico), emp = op.empresas.find((x) => x.id === f.empresa);
  const fichas: Ficha[] = [];
  if (f.q) fichas.push([`«${f.q}»`, () => setQ('')]);
  // El período de un toque ya se ve encendido en su botón; aquí solo sale el elegido a mano
  if ((f.desde || f.hasta) && !activo) fichas.push([`${f.desde ? fecha(f.desde) : '…'} a ${f.hasta ? fecha(f.hasta) : '…'}`, () => poner({ desde: '', hasta: '' })]);
  if (med) fichas.push([`${med.nombre} ${med.apellido}`.trim(), () => poner({ medico: 0 })]);
  if (emp) fichas.push([emp.nombre, () => poner({ empresa: 0 })]);
  if (f.evolucion) fichas.push([f.evolucion === 'si' ? 'Con nota de evolución' : 'Sin nota de evolución', () => poner({ evolucion: '' })]);
  if (f.consentimiento) fichas.push([f.consentimiento === 'si' ? 'Con consentimiento' : 'Sin consentimiento', () => poner({ consentimiento: '' })]);
  const masN = [f.medico, f.empresa, f.evolucion, f.consentimiento].filter(Boolean).length + ((f.desde || f.hasta) && !activo ? 1 : 0);
  const id = (v: string) => (v === TODOS ? 0 : Number(v) || 0);
  return (
    <>
      <BarraLista clase="print:hidden">
        <Buscador id="emBuscar" tecla="/" valor={q} onCambiar={setQ} placeholder="Paciente, cédula o código…" etiqueta="Buscar evaluación" />
        <div className="flex flex-wrap gap-2" role="group" aria-label="Período">
          {per.map(([k, t, d, h]) => <Chip key={k} seleccionado={activo === k} className="flex-1 justify-center pointer-coarse:h-12 sm:flex-none"
            onClick={() => poner(activo === k ? { desde: '', hasta: '' } : { desde: d, hasta: h })}>{t}</Chip>)}
        </div>
        <Boton variante="ghost" icono="sliders-horizontal" aria-expanded={abierto} aria-controls="emFilMas" onClick={() => setAbierto(!abierto)}>
          Más filtros{masN > 0 && <Conteo tono="acento">{masN}</Conteo>}</Boton>
      </BarraLista>
      <div id="emFilMas" className={cn('grid-cols-1 gap-4 p-4 print:hidden sm:grid-cols-2 lg:grid-cols-3', abierto ? 'grid' : 'hidden')}>
        <Fecha etiqueta="Desde" valor={f.desde} max={f.hasta || undefined} onCambiar={(v) => poner({ desde: v })} />
        <Fecha etiqueta="Hasta" valor={f.hasta} min={f.desde || undefined} onCambiar={(v) => poner({ hasta: v })} />
        <Seleccion etiqueta="Médico que firma" valor={f.medico ? String(f.medico) : TODOS} onCambiar={(v) => poner({ medico: id(v) })}
          opciones={[{ valor: TODOS, etiqueta: 'Todos los médicos' }, ...op.medicos.map((m) => ({ valor: String(m.id), etiqueta: `${m.nombre} ${m.apellido}`.trim() }))]} />
        {op.empresas.length > 0 && <Seleccion etiqueta="Empresa" valor={f.empresa ? String(f.empresa) : TODOS} onCambiar={(v) => poner({ empresa: id(v) })}
          opciones={[{ valor: TODOS, etiqueta: 'Todas las empresas' }, ...op.empresas.map((x) => ({ valor: String(x.id), etiqueta: x.nombre }))]} />}
        <div className="flex min-w-0 flex-col items-start gap-1.5"><Rotulo>Nota de evolución</Rotulo>
          <Alternar etiqueta="Nota de evolución" valor={f.evolucion} onCambiar={(v) => poner({ evolucion: v })} opciones={[{ valor: '', etiqueta: 'Todas' }, { valor: 'si', etiqueta: 'Con nota' }, { valor: 'no', etiqueta: 'Sin nota' }]} /></div>
        <div className="flex min-w-0 flex-col items-start gap-1.5"><Rotulo>Consentimiento</Rotulo>
          <Alternar etiqueta="Consentimiento" valor={f.consentimiento} onCambiar={(v) => poner({ consentimiento: v })} opciones={[{ valor: '', etiqueta: 'Todos' }, { valor: 'si', etiqueta: 'Firmado' }, { valor: 'no', etiqueta: 'Sin firmar' }]} /></div>
      </div>
      {(fichas.length > 0 || activo) && <div className={cn('flex flex-wrap items-center gap-2 px-4 pb-4 print:hidden', !abierto && 'pt-4')} role="group" aria-label="Filtros aplicados">
        {fichas.map(([t, fn]) => <Chip key={t} onQuitar={fn}>{t}</Chip>)}
        <Boton variante="ghost" tamano="sm" icono="filter-x" onClick={quitar}>Limpiar todo</Boton>
      </div>}
    </>
  );
}
