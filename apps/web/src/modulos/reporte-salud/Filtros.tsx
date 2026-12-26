import { useState } from 'react';
import type { FiltrosRs } from '@ecovita/shared';
import { Alternar, BarraLista, Boton, CampoNumero, Fecha, Interruptor, Rotulo, Seleccion, Tarjeta, fecha } from '@/kit';
import { Chip } from '@/components/ecognia/Chips';
import { Conteo } from '@/components/ecognia/Insignias';
import { cn } from '@/lib/utils';
import type { OpcionesRs } from './api';

/**
 * Filtros del reporte: empresa a la vista, atajos de período (Este mes · 3 meses · Este año · Todo) y «Más filtros» con
 * fechas, sexo, edad, estado y «todas las evaluaciones» (auditoría). Lo aplicado queda como fichas que se quitan con un
 * toque. Por defecto solo evaluaciones firmadas y una por persona (decisión de Carlos). Parte B M1: piezas del kit.
 */
export type PonerRs = (c: Partial<FiltrosRs>) => void;
const TODAS = '_todas';
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
function periodos(): [string, string, string, string][] {
  const h = new Date(), hoy = iso(h), tres = new Date(h); tres.setMonth(h.getMonth() - 3);
  return [['mes', 'Este mes', iso(new Date(h.getFullYear(), h.getMonth(), 1)), hoy], ['3m', 'Últimos 3 meses', iso(tres), hoy], ['anio', 'Este año', `${h.getFullYear()}-01-01`, hoy]];
}
const ESTADO = { finalizado: 'Solo firmadas', borrador: 'Solo borradores', todos: 'Firmadas y borradores' } as const;
const CHIP = 'flex-1 justify-center pointer-coarse:h-12 sm:flex-none';

export function FiltrosRsBar({ f, op, poner, quitar }: { f: FiltrosRs; op: OpcionesRs; poner: PonerRs; quitar: () => void }) {
  const [abierto, setAbierto] = useState(false);
  const per = periodos(), activo = per.find(([, , d, h]) => f.desde === d && f.hasta === h)?.[0];
  const emp = op.empresas.find((x) => x.id === f.empresa);
  const fichas: [string, () => void][] = [];
  if (emp) fichas.push([emp.nombre, () => poner({ empresa: 0 })]);
  if ((f.desde || f.hasta) && !activo) fichas.push([`${f.desde ? fecha(f.desde) : '…'} a ${f.hasta ? fecha(f.hasta) : 'hoy'}`, () => poner({ desde: '', hasta: '' })]);
  if (f.sexo) fichas.push([f.sexo === 'M' ? 'Masculino' : 'Femenino', () => poner({ sexo: '' })]);
  if (f.edad_desde || f.edad_hasta) fichas.push([`Edad ${f.edad_desde || '…'} a ${f.edad_hasta || '…'}`, () => poner({ edad_desde: 0, edad_hasta: 0 })]);
  if (f.estado !== 'finalizado') fichas.push([ESTADO[f.estado], () => poner({ estado: 'finalizado' })]);
  if (f.todas) fichas.push(['Todas las evaluaciones', () => poner({ todas: false })]);
  const masN = [f.sexo, f.edad_desde || f.edad_hasta, f.estado !== 'finalizado', f.todas].filter(Boolean).length + ((f.desde || f.hasta) && !activo ? 1 : 0);
  return (
    <Tarjeta libre clase="flex min-w-0 flex-col" role="search" aria-label="Filtros del reporte">
      <BarraLista>
        <Seleccion className="min-w-0 flex-1 basis-64" aria-label="Empresa" valor={f.empresa ? String(f.empresa) : TODAS} onCambiar={(v) => poner({ empresa: v === TODAS ? 0 : Number(v) || 0 })}
          opciones={[{ valor: TODAS, etiqueta: 'Todas las empresas' }, ...op.empresas.map((x) => ({ valor: String(x.id), etiqueta: x.nombre }))]} />
        <div className="flex flex-wrap gap-2" role="group" aria-label="Período">
          {per.map(([k, t, d, h]) => <Chip key={k} seleccionado={activo === k} className={CHIP}
            onClick={() => poner(activo === k ? { desde: '', hasta: '' } : { desde: d, hasta: h })}>{t}</Chip>)}
          <Chip seleccionado={!f.desde && !f.hasta} className={CHIP} onClick={() => poner({ desde: '', hasta: '' })}>Todo</Chip>
        </div>
        <Boton variante="ghost" icono="sliders-horizontal" aria-expanded={abierto} aria-controls="rsFilMas" onClick={() => setAbierto(!abierto)}>
          Más filtros{masN > 0 && <Conteo tono="acento">{masN}</Conteo>}</Boton>
      </BarraLista>
      <div id="rsFilMas" className={cn('grid-cols-1 gap-4 border-t border-border p-4 sm:grid-cols-2 lg:grid-cols-3', abierto ? 'grid' : 'hidden')}>
        <Fecha etiqueta="Desde" valor={f.desde} max={f.hasta || undefined} onCambiar={(v) => poner({ desde: v })} />
        <Fecha etiqueta="Hasta" valor={f.hasta} min={f.desde || undefined} onCambiar={(v) => poner({ hasta: v })} />
        <div className="flex min-w-0 flex-col items-start gap-1.5"><Rotulo>Sexo</Rotulo>
          <Alternar etiqueta="Sexo" valor={f.sexo} onCambiar={(v) => poner({ sexo: v as FiltrosRs['sexo'] })} opciones={[{ valor: '', etiqueta: 'Todos' }, { valor: 'M', etiqueta: 'Masculino' }, { valor: 'F', etiqueta: 'Femenino' }]} /></div>
        <div className="grid grid-cols-2 gap-2">
          <CampoNumero etiqueta="Edad desde" min={0} max={120} valor={f.edad_desde || ''} onCambiar={(v) => poner({ edad_desde: Math.max(0, Math.trunc(Number(v) || 0)) })} />
          <CampoNumero etiqueta="Edad hasta" min={0} max={120} valor={f.edad_hasta || ''} onCambiar={(v) => poner({ edad_hasta: Math.max(0, Math.trunc(Number(v) || 0)) })} />
        </div>
        <Seleccion etiqueta="Evaluaciones" valor={f.estado} onCambiar={(v) => poner({ estado: v as FiltrosRs['estado'] })}
          opciones={Object.entries(ESTADO).map(([k, t]) => ({ valor: k, etiqueta: t }))} />
        <div className="flex min-w-0 flex-col gap-1.5 sm:col-span-full">
          <Interruptor etiqueta="Todas las evaluaciones del período (auditoría)" checked={f.todas} onChange={(e) => poner({ todas: e.target.checked })} />
          <small className="text-sm text-muted-foreground">Si no, cada persona cuenta una vez, con su última evaluación. Las anuladas nunca cuentan.</small></div>
      </div>
      {fichas.length > 0 && <div className="flex flex-wrap items-center gap-2 border-t border-border p-4" role="group" aria-label="Filtros aplicados">
        {fichas.map(([t, fn]) => <Chip key={t} onQuitar={fn}>{t}</Chip>)}
        <Boton variante="ghost" tamano="sm" icono="filter-x" onClick={quitar}>Limpiar todo</Boton>
      </div>}
    </Tarjeta>
  );
}
