import type { DatosBitacora, DetalleBitacora, FilaBitacora, FiltrosBitacora } from '@ecovita/shared';
import { CAT_INFO, sinFormula } from '@ecovita/shared';
import { api } from '@/lib/api';
import { HojaX, type EstiloX } from '@/lib/xlsx-hoja';
import { libroX } from '@/lib/xlsx-libro';
import { guardar } from '../../docmed/pdf/bytes';

/** Bitácora → /api/configuracion/bitacora(…): lista con filtros, detalle y exportar (Excel con el formato del CRM). */
export const F0: FiltrosBitacora = { rango: '7d', desde: '', hasta: '', usuario: '', modulo: '', accion: '', cat: '', q: '', page: 1, tras: '' };
export const qs = (f: FiltrosBitacora) => new URLSearchParams(Object.entries(f).filter(([, v]) => v !== '' && v !== undefined).map(([k, v]) => [k, String(v)])).toString();
export const clave = (f: FiltrosBitacora) => `/api/configuracion/bitacora?${qs(f)}`;
export const leer = (f: FiltrosBitacora) => api<DatosBitacora>(clave(f), { cache: 'no-store' });
export const detalle = (id: number) => api<DetalleBitacora>(`/api/configuracion/bitacora_detalle?id=${id}`, { cache: 'no-store' });

const CAB: EstiloX = { b: true, color: '#FFFFFF', bg: '#0F766E', h: 'center', v: 'center', wrap: true, borde: true, bordeColor: '#0F766E' };
const COLS: [string, number][] = [['Fecha y hora', 19], ['Persona', 26], ['Rol', 12], ['Módulo', 18], ['Acción', 24], ['Categoría', 12], ['Descripción', 70], ['IP', 16]];
const fh = (iso: string) => new Date(iso).toLocaleString('es-DO', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' });

/** Exporta lo filtrado (máx. 5 000) a Excel o CSV; el servidor anota la exportación en la bitácora. */
export async function exportar(f: FiltrosBitacora, formato: 'xlsx' | 'csv') {
  const r = await api<{ desde: string; hasta: string; filas: FilaBitacora[] }>(`/api/configuracion/bitacora_exportar?${qs(f)}`, { cache: 'no-store' });
  const nombre = `bitacora_${r.desde}_a_${r.hasta}`;
  if (formato === 'csv') {
    const esc = (v: unknown) => `"${sinFormula(v).replace(/"/g, '""')}"`;
    const txt = [COLS.map(([t]) => t), ...r.filas.map((x) => [fh(x.fecha), x.usuario, x.rol, x.modulo, x.accion, CAT_INFO[x.cat][0], x.descripcion, x.ip])].map((l) => l.map(esc).join(',')).join('\r\n');
    guardar(new Blob(['﻿', txt], { type: 'text/csv;charset=utf-8' }), `${nombre}.csv`);
    return r.filas.length;
  }
  const h = new HojaX('Bitácora');
  h.anchos = COLS.map(([, w]) => w);
  h.alto(1, 24).alto(2, 18).alto(3, 24);
  h.celda(1, 1, 'Bitácora de actividad', { b: true, sz: 14, color: '#0F172A', v: 'center' }).unir(1, 1, 1, COLS.length);
  h.celda(2, 1, `Del ${r.desde.split('-').reverse().join('/')} al ${r.hasta.split('-').reverse().join('/')} · ${r.filas.length} registro(s) · generado ${fh(new Date().toISOString())}`, { sz: 9, i: true, color: '#475569' }).unir(2, 1, 2, COLS.length);
  COLS.forEach(([t], i) => h.celda(3, i + 1, t, CAB));
  r.filas.forEach((x, k) => {
    const z: EstiloX = { bg: k % 2 ? '#F8FAFC' : '#FFFFFF', borde: true, bordeColor: '#E2E8F0', v: 'top', wrap: true };
    h.fila(4 + k, [fh(x.fecha), x.usuario, x.rol, x.modulo, x.accion, CAT_INFO[x.cat][0], x.descripcion, x.ip], [z, z, z, z, z, { ...z, color: CAT_INFO[x.cat][1].toUpperCase(), b: true }, z, z]);
  });
  if (r.filas.length) h.autofiltro(`A3:H${3 + r.filas.length}`);
  h.inmovilizar(3, 0).titulosImpresion(3, 3).pie(`Bitácora ${r.desde} a ${r.hasta}`);
  guardar(await libroX([h]), `${nombre}.xlsx`);
  return r.filas.length;
}
