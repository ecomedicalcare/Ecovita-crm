import { ORDENES_INV, type FiltrosInv, type OpcionesInv, type ResumenInv } from '@ecovita/shared';
import { BotonIcono, Icono, Segmentado, type OpcionSeg } from '@/kit';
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
  return (
    <section className="ck-card iv-fil" role="search">
      <div className="iv-barra">
        <div className="ck-search"><Icono n="search" /><input id="ivBuscar" type="search" className="ck-input" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" aria-label="Buscar"
          placeholder={mov ? 'Artículo, comprobante, referencia o persona…' : 'Artículo, código, código de barras, marca, proveedor o ubicación…'} /><span className="ck-kbd">/</span></div>
        <select className="ck-select" value={f.almacen || ''} onChange={(e) => poner({ almacen: Number(e.target.value) || 0 })} aria-label="Almacén">
          <option value="">Todos los almacenes</option>{op.almacenes.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}</select>
        <select className="ck-select" value={f.area} onChange={(e) => poner({ area: e.target.value })} aria-label="Área"><option value="">Todas las áreas</option>{op.areas.map((a) => <option key={a}>{a}</option>)}</select>
        {!mov && <select className="ck-select" value={f.orden} onChange={(e) => poner({ orden: e.target.value as FiltrosInv['orden'] })} aria-label="Ordenar">
          {ORDENES_INV.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>}
        {mov && <>
          <Segmentado opciones={TIPOS} valor={f.tipo} onCambiar={(v) => poner({ tipo: v as FiltrosInv['tipo'] })} />
          <span className="iv-fechas"><label className="iv-fecha"><span>Desde</span><input type="date" className="ck-input ck-date" value={f.desde} max={f.hasta || undefined} onChange={(e) => poner({ desde: e.target.value })} /></label>
          <label className="iv-fecha"><span>Hasta</span><input type="date" className="ck-input ck-date" value={f.hasta} min={f.desde || undefined} onChange={(e) => poner({ hasta: e.target.value })} /></label></span>
        </>}
        <BotonIcono icono="filter-x" etiqueta="Quitar filtros" disabled={!hay} onClick={quitar} />
      </div>
      {!!r?.categorias.length && <CategoriasInv cats={r.categorias} activa={f.categoria} elegir={(c) => poner({ categoria: c })} />}
    </section>
  );
}
