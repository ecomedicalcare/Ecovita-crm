import { ORDENES_INV, type FiltrosInv, type OpcionesInv, type ResumenInv } from '@ecovita/shared';
import { BotonIcono, Buscador, Fecha, Segmentado, Seleccion, Tarjeta, type OpcionSeg } from '@/kit';
import { CategoriasInv } from './Categorias';

/**
 * Filtros (ivSecLista): búsqueda con «/» (nombre, código, barras, marca, proveedor, ubicación), área y orden; en Movimientos,
 * tipo (entradas, salidas, ajustes) y fechas. Debajo, las fichas de categoría. Todo vive en la URL.
 */
export type PonerInv = (c: Partial<FiltrosInv>) => void;
interface Props { f: FiltrosInv; op: OpcionesInv; r: ResumenInv | undefined; q: string; setQ: (v: string) => void; poner: PonerInv; quitar: () => void }
const TIPOS: OpcionSeg[] = [{ valor: '', titulo: 'Todos' }, { valor: 'entrada', titulo: 'Entradas' }, { valor: 'salida', titulo: 'Salidas' }, { valor: 'ajuste', titulo: 'Ajustes' }, { valor: 'transferencia', titulo: 'Transferencias' }];

export function FiltrosInvBar({ f, op, r, q, setQ, poner, quitar }: Props) {
  const mov = f.vista === 'movimientos', hay = !!(f.q || f.categoria || f.area || f.almacen || f.tipo || f.desde || f.hasta || f.orden !== 'nombre');
  const todas = (ops: string[], t: string) => [{ valor: '', etiqueta: t }, ...ops.map((o) => ({ valor: o, etiqueta: o }))];
  return (
    <Tarjeta como="section" libre clase="flex flex-col gap-4 p-4" role="search" aria-label="Buscar y filtrar el inventario">
      <div className="flex flex-wrap items-center justify-end gap-2 max-sm:*:basis-full">
        <Buscador id="ivBuscar" valor={q} onCambiar={setQ} tecla="/" etiqueta="Buscar en el inventario" clase="basis-72"
          placeholder={mov ? 'Artículo, comprobante, referencia o persona…' : 'Artículo, código, código de barras, marca, proveedor o ubicación…'} />
        <Seleccion aria-label="Almacén" className="min-w-0 basis-48" valor={f.almacen ? String(f.almacen) : ''} onCambiar={(v) => poner({ almacen: Number(v) || 0 })}
          opciones={[{ valor: '', etiqueta: 'Todos los almacenes' }, ...op.almacenes.map((a) => ({ valor: String(a.id), etiqueta: a.nombre }))]} />
        <Seleccion aria-label="Área" className="min-w-0 basis-48" valor={f.area} onCambiar={(v) => poner({ area: v })} opciones={todas(op.areas, 'Todas las áreas')} />
        {!mov && <Seleccion aria-label="Ordenar" className="min-w-0 basis-48" valor={f.orden} onCambiar={(v) => poner({ orden: v as FiltrosInv['orden'] })} opciones={ORDENES_INV.map(([v, l]) => ({ valor: v, etiqueta: l }))} />}
        {mov && <>
          <Segmentado opciones={TIPOS} valor={f.tipo} onCambiar={(v) => poner({ tipo: v as FiltrosInv['tipo'] })} />
          <span className="flex flex-wrap gap-2 max-sm:*:flex-1"><Fecha aria-label="Desde" placeholder="Desde" valor={f.desde} max={f.hasta || undefined} onCambiar={(v) => poner({ desde: v })} />
            <Fecha aria-label="Hasta" placeholder="Hasta" valor={f.hasta} min={f.desde || undefined} onCambiar={(v) => poner({ hasta: v })} /></span>
        </>}
        <BotonIcono icono="filter-x" etiqueta="Quitar filtros" disabled={!hay} onClick={quitar} />
      </div>
      {!!r?.categorias.length && <CategoriasInv cats={r.categorias} activa={f.categoria} elegir={(c) => poner({ categoria: c })} />}
    </Tarjeta>
  );
}
