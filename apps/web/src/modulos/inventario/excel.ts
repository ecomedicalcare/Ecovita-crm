import { ESTADOS_INV, type ArticuloInv, type FiltrosInv } from '@ecovita/shared';
import { api } from '@/lib/api';
import { libroXlsx } from '@/lib/xlsx';
import { guardar } from '../docmed/pdf/bytes';
import { B, qf } from './api';

/** Excel de la lista con el filtro actual (exportar_excel del CRM): existencias valorizadas con autofiltro. Queda en la bitácora. */
export async function excelInv(f: FiltrosInv): Promise<void> {
  const r = await api<{ centro: string; filas: ArticuloInv[] }>(`${B}excel?${qf(f)}`, { cache: 'no-store' }), d = new Date();
  const blob = await libroXlsx({
    nombre: 'Existencias', titulo: `${r.centro} · Inventario médico`, sub: `Existencias valorizadas · ${r.filas.length} artículo(s) · Generado el ${d.toLocaleString('es-DO', { dateStyle: 'medium', timeStyle: 'short' })}`,
    cabecera: ['Código', 'Artículo', 'Categoría', 'Área', 'Presentación', 'Unidad', 'Existencia', 'Mínimo', 'Máximo', 'Costo prom. RD$', 'Valor RD$', 'Consumo diario', 'Cobertura (días)', 'Estado', 'Ubicación', 'Proveedor', 'Lote', 'Vence'],
    filas: r.filas.map((a) => [a.codigo, a.nombre, a.categoria, a.area, a.presentacion, a.unidad, a.stock_actual, a.stock_minimo, a.stock_maximo ?? '', a.costo_unitario, a.valor, a.consumo_dia,
      a.cobertura ?? '', ESTADOS_INV[a.estado].l, a.ubicacion, a.proveedor, a.lote, a.fecha_vencimiento ? a.fecha_vencimiento.split('-').reverse().join('/') : '']),
    anchos: [10, 38, 20, 16, 18, 9, 10, 9, 9, 13, 13, 11, 11, 13, 20, 20, 10, 11],
  });
  guardar(blob, `inventario_existencias_${d.toISOString().slice(0, 10)}.xlsx`);
}
