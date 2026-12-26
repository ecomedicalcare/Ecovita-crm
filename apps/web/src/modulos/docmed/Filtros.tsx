import type { OpcionesDocs } from '@ecovita/shared';
import { BotonIcono, Buscador, Fecha, Seleccion, Tarjeta } from '@/kit';
import type { FiltrosDocs } from './api';

/**
 * Filtros de Recetas y Órdenes: búsqueda con «/» (paciente, cédula o número), médico, vigencia y fechas. El tipo lo
 * eligen las pestañas de arriba (la pestaña elige el conjunto y el filtro afina dentro; Carlos, 7-dic-2026).
 */
interface Props { f: FiltrosDocs; op: OpcionesDocs; q: string; setQ: (v: string) => void; poner: (c: Partial<FiltrosDocs>) => void; quitar: () => void }
const VIGENCIAS = [{ valor: '', etiqueta: 'Cualquier vigencia' }, { valor: 'vigentes', etiqueta: 'Vigentes' }, { valor: 'pronto', etiqueta: 'Vencen en 5 días o menos' },
  { valor: 'vencidas', etiqueta: 'Vencidas' }, { valor: 'anuladas', etiqueta: 'Anuladas' }];

export function FiltrosDocs({ f, op, q, setQ, poner, quitar }: Props) {
  const hay = !!(f.q || f.medico || f.vig || f.desde || f.hasta);
  return (
    <Tarjeta como="section" libre clase="flex flex-wrap items-center justify-end gap-2 p-4 max-sm:*:basis-full" role="search" aria-label="Buscar y filtrar documentos">
      <Buscador id="dmBuscar" valor={q} onCambiar={setQ} tecla="/" etiqueta="Buscar documentos" clase="basis-72" placeholder="Paciente, cédula o número de documento…" />
      <Seleccion aria-label="Médico" className="min-w-0 basis-48" valor={f.medico ? String(f.medico) : ''} onCambiar={(v) => poner({ medico: Number(v) || 0 })}
        opciones={[{ valor: '', etiqueta: 'Todos los médicos' }, ...op.medicos.map((m) => ({ valor: String(m.id), etiqueta: m.nombre }))]} />
      <Seleccion aria-label="Vigencia" className="min-w-0 basis-48" valor={f.vig} onCambiar={(v) => poner({ vig: v })} opciones={VIGENCIAS} />
      <span className="flex gap-2 *:w-40 max-sm:*:w-auto max-sm:*:flex-1">
        <Fecha aria-label="Desde" placeholder="Desde" valor={f.desde} max={f.hasta || undefined} onCambiar={(v) => poner({ desde: v })} />
        <Fecha aria-label="Hasta" placeholder="Hasta" valor={f.hasta} min={f.desde || undefined} onCambiar={(v) => poner({ hasta: v })} />
      </span>
      <BotonIcono icono="filter-x" etiqueta="Quitar filtros" disabled={!hay} onClick={quitar} />
    </Tarjeta>
  );
}
