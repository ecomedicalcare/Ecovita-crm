import type { FiltrosItem, ItemCat } from '@ecovita/shared';
import { api } from '@/lib/api';
import { HojaX, type EstiloX } from '@/lib/xlsx-hoja';
import { libroX } from '@/lib/xlsx-libro';
import { guardar } from '../../docmed/pdf/bytes';
import { leerArchivo } from '../../vademecum/xlsx';
import { B, qf } from '../api';

/**
 * Excel de Cambios masivos (item-masivos-export.php / item-masivos-import.php): título, instrucciones, encabezados en la fila 3
 * y datos desde la 4; se edita y se vuelve a subir. Cada fila se identifica por «id» (o por el código ITM si falta).
 */
const COLS: [string, number][] = [['id *(no editar)*', 9], ['codigo (referencia)', 13], ['nombre *', 42], ['categoria *', 24], ['subcategoria', 22], ['unidad *', 16], ['precio *', 12], ['estatus *', 11]];
const CAB: EstiloX = { b: true, color: '#FFFFFF', bg: '#0E7490', h: 'center', v: 'center', wrap: true, borde: true, bordeColor: '#0E7490' };

export async function exportarExcel(f: FiltrosItem) {
  const r = await api<{ centro: string; items: ItemCat[] }>(`${B}exportar?${qf(f)}`, { cache: 'no-store' }), d = new Date();
  const h = new HojaX('Ítems');
  h.anchos = COLS.map(([, w]) => w);
  h.alto(1, 24).alto(2, 30).alto(3, 26);
  h.celda(1, 1, `${r.centro} · Ítems — Cambios masivos`, { b: true, sz: 14, color: '#0F172A', v: 'center' }).unir(1, 1, 1, COLS.length);
  h.celda(2, 1, 'No borres ni cambies la columna "id": es la que identifica cada ítem al volver a importar. Edita nombre, categoria, subcategoria, unidad, precio y estatus (activo/inactivo). Categoría, subcategoría y unidad deben existir en el catálogo.',
    { sz: 9, i: true, color: '#475569', bg: '#ECFEFF', wrap: true, v: 'center' }).unir(2, 1, 2, COLS.length, { bg: '#ECFEFF' });
  COLS.forEach(([t], i) => h.celda(3, i + 1, t, CAB));
  r.items.forEach((it, k) => {
    const z: EstiloX = { bg: k % 2 ? '#F8FAFC' : '#FFFFFF', borde: true, bordeColor: '#E2E8F0', v: 'center' };
    h.fila(4 + k, [it.id, it.codigo, it.nombre, it.categoria, it.subcategoria, it.unidad, it.precio, it.estatus],
      [{ ...z, color: '#94A3B8' }, { ...z, color: '#475569' }, z, z, z, z, { ...z, fmt: '#,##0.00' }, z]);
  });
  if (r.items.length) h.autofiltro(`A3:H${3 + r.items.length}`);
  h.inmovilizar(3, 0).titulosImpresion(3, 3).pie(`${r.centro} — Ítems — ${d.toLocaleDateString('es-DO')}`);
  const p = (n: number) => String(n).padStart(2, '0');
  guardar(await libroX([h], r.centro), `items_${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}.xlsx`);
  return r.items.length;
}

/** Lee el .xlsx o .csv y lo convierte en filas con los nombres de columna del CRM (sin «*» ni «(…)»). */
const limpiar = (t: string) => t.replace(/\([^)]*\)/g, '').replace(/\*/g, '').trim().toLowerCase();
const ALIAS: Record<string, string[]> = { id: ['id'], codigo: ['codigo', 'código', 'code', 'referencia'], nombre: ['nombre', 'name'], categoria: ['categoria', 'categoría', 'category'],
  subcategoria: ['subcategoria', 'subcategoría', 'subcategory'], unidad: ['unidad', 'item unidad', 'unit'], precio: ['precio', 'price'], estatus: ['estatus', 'estado', 'status'] };
export async function leerImport(file: File): Promise<Record<string, string | number>[]> {
  if (file.size > 5 * 1024 * 1024) throw new Error('El archivo supera el límite de 5 MB.');
  if (!/\.(xlsx|csv)$/i.test(file.name)) throw new Error('Formato no permitido. Usa .xlsx o .csv.');
  const filas = await leerArchivo(file);
  const iCab = filas.findIndex((r) => r.map((c) => limpiar(String(c ?? ''))).includes('nombre'));
  if (iCab < 0) throw new Error('No encontré la fila de encabezados (con la columna «nombre»).');
  const cab = filas[iCab]!.map((c) => limpiar(String(c ?? '')));
  const col = (campo: string) => cab.findIndex((c) => ALIAS[campo]!.includes(c));
  const idx = Object.fromEntries(Object.keys(ALIAS).map((k) => [k, col(k)]));
  return filas.slice(iCab + 1).map((r, k) => ({ fila: iCab + 2 + k, ...Object.fromEntries(Object.entries(idx).map(([k2, i]) => [k2, i >= 0 ? String(r[i] ?? '').trim() : ''])) }))
    .filter((x) => Object.entries(x).some(([k2, v]) => k2 !== 'fila' && String(v) !== ''));
}
