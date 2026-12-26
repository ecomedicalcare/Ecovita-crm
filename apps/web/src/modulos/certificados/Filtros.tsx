import type { OpcionesCert } from '@ecovita/shared';
import { FILTROS_APOSTILLA } from '@ecovita/shared';
import { BotonIcono, Buscador, Fecha, Seleccion, Tarjeta } from '@/kit';
import type { FiltrosCert } from './api';
import { LISTA_TIPOS, TIPOS, dr } from './util';

/**
 * Filtros de Certificados: búsqueda con «/» (paciente, cédula o número), tipo, médico, empresa, apostilla y fechas. El
 * estado lo eligen las pestañas de arriba (la pestaña elige el conjunto y el filtro afina dentro; Carlos, 7-dic-2026).
 */
interface Props { f: FiltrosCert; op: OpcionesCert; q: string; setQ: (v: string) => void; poner: (c: Partial<Record<string, string | number>>) => void; quitar: () => void; hay: boolean }

export function FiltrosCert({ f, op, q, setQ, poner, quitar, hay }: Props) {
  return (
    <Tarjeta como="section" libre clase="flex flex-wrap items-center justify-end gap-2 p-4 max-sm:*:basis-full" role="search" aria-label="Buscar y filtrar certificados">
      <Buscador id="cxBuscar" valor={q} onCambiar={setQ} tecla="/" etiqueta="Buscar certificados" clase="basis-72" placeholder="Paciente, cédula o N.º de certificado…" />
      <Seleccion aria-label="Tipo" className="min-w-0 basis-40" valor={f.tipo} onCambiar={(v) => poner({ tipo: v })}
        opciones={[{ valor: '', etiqueta: 'Todos los tipos' }, ...LISTA_TIPOS.map((k) => ({ valor: k, etiqueta: TIPOS[k].corto }))]} />
      <Seleccion aria-label="Médico" className="min-w-0 basis-48" valor={f.medico ? String(f.medico) : ''} onCambiar={(v) => poner({ medico: Number(v) || 0 })}
        opciones={[{ valor: '', etiqueta: 'Todos los médicos' }, ...op.medicos.map((m) => ({ valor: String(m.id), etiqueta: `${dr(m.sexo)} ${m.nombre} ${m.apellido}` }))]} />
      {op.empresas.length > 0 && <Seleccion aria-label="Empresa" className="min-w-0 basis-48" valor={f.empresa ? String(f.empresa) : ''} onCambiar={(v) => poner({ empresa: Number(v) || 0 })}
        opciones={[{ valor: '', etiqueta: 'Todas las empresas' }, ...op.empresas.map((x) => ({ valor: String(x.id), etiqueta: x.nombre }))]} />}
      <Seleccion aria-label="Apostilla" className="min-w-0 basis-48" valor={f.apostilla} onCambiar={(v) => poner({ apostilla: v })}
        opciones={FILTROS_APOSTILLA.map(([v, l]) => ({ valor: v, etiqueta: v ? l : 'Con o sin apostilla' }))} />
      <span className="flex gap-2 *:w-40 max-sm:*:w-auto max-sm:*:flex-1">
        <Fecha aria-label="Desde" placeholder="Desde" valor={f.desde} max={f.hasta || undefined} onCambiar={(v) => poner({ desde: v, fecha: '' })} />
        <Fecha aria-label="Hasta" placeholder="Hasta" valor={f.hasta} min={f.desde || undefined} onCambiar={(v) => poner({ hasta: v, fecha: '' })} />
        <Fecha aria-label="Día exacto" placeholder="Día exacto" valor={f.fecha} onCambiar={(v) => poner({ fecha: v, desde: '', hasta: '' })} />
      </span>
      <BotonIcono icono="filter-x" etiqueta="Quitar filtros" disabled={!hay} onClick={quitar} />
    </Tarjeta>
  );
}
