import { useMemo } from 'react';
import type { CategoriaPacs, DatosPlantillasPacs, PlantillaAdminPacs } from '@ecovita/shared';
import { catDe, type Filtros } from './usePlantillas';
import { hace } from '@/kit/formato';
import { sinTildes } from './util';

/**
 * Lista de la vista Tarjetas (Lista.filtrar de pacs-plantillas.js): en el orden de «Plantillas rápidas» (el que se arma
 * arrastrando), con los conteos de cada filtro calculados sin ese mismo filtro (como el CRM): Normal/Patológica, cada
 * categoría y cada tipo de estudio.
 */
export const porOrden = (d: DatosPlantillasPacs, m: string) => d.plantillas.filter((p) => p.modalidad === m)
  .sort((a, b) => a.orden - b.orden || (a.tipo || '').localeCompare(b.tipo || '', 'es') || a.nombre.localeCompare(b.nombre, 'es'));

export function useLista(d: DatosPlantillasPacs | undefined, f: Filtros, tiposCat: string[]) {
  return useMemo(() => {
    const vacio = { lista: [] as PlantillaAdminPacs[], clas: { todas: 0, normal: 0, patologica: 0 }, nCat: {} as Record<string, number>, baseCat: 0, tipos: [] as { grupo: string; items: [string, number][] }[] };
    if (!d) return vacio;
    const m = f.modalidad, q = sinTildes(f.q.trim()).split(/\s+/).filter(Boolean), todas = porOrden(d, m), cats = d.categorias.filter((c) => c.modalidad === m);
    const txt = new Map(todas.map((p) => [p.id, sinTildes(`${p.nombre} ${p.tipo} ${p.tecnica} ${p.hallazgos} ${p.conclusion} ${p.recomendaciones}`.replace(/<[^>]*>/g, ' '))]));
    const pasa = (p: PlantillaAdminPacs, sin: 'clas' | 'cat' | 'tipo' | '') => (sin === 'tipo' || !f.tipo || (p.tipo || '') === f.tipo)
      && (!f.estado || p.activa === (f.estado === '1')) && (sin === 'clas' || f.clas === 'todas' || p.clasificacion === f.clas)
      && (sin === 'cat' || !f.cat || String(catDe(d, m, p.tipo)) === f.cat) && q.every((w) => txt.get(p.id)!.includes(w));
    const lista = todas.filter((p) => pasa(p, ''));
    const sinClas = todas.filter((p) => pasa(p, 'clas')), normal = sinClas.filter((p) => p.clasificacion !== 'patologica').length;
    const baseCat = todas.filter((p) => pasa(p, 'cat')), nCat: Record<string, number> = {};
    for (const p of baseCat) { const k = String(catDe(d, m, p.tipo)); nCat[k] = (nCat[k] ?? 0) + 1; }
    const nTipo = new Map<string, number>(); for (const p of todas) nTipo.set(p.tipo || '', (nTipo.get(p.tipo || '') ?? 0) + 1);
    const catalogo = [...new Set([...tiposCat, ...[...nTipo.keys()].filter(Boolean)])].sort((a, b) => a.localeCompare(b, 'es'));
    const grupo = (c: CategoriaPacs | null) => catalogo.filter((t) => (c ? catDe(d, m, t) === c.id : !cats.some((x) => x.id === catDe(d, m, t)))).map((t) => [t, nTipo.get(t) ?? 0] as [string, number]);
    const tipos = [...cats.map((c) => ({ grupo: c.nombre, items: grupo(c) })), { grupo: cats.length ? 'Sin categoría' : '', items: grupo(null) }].filter((g) => g.items.length);
    return { lista, clas: { todas: sinClas.length, normal, patologica: sinClas.length - normal }, nCat, baseCat: baseCat.length, tipos };
  }, [d, f.modalidad, f.q, f.cat, f.clas, f.estado, f.tipo, tiposCat]);
}

/** inf-3b: cuánto se usa (informes que la aplicaron). */
export const textoUso = (p: PlantillaAdminPacs) => !p.usos ? 'Sin usar todavía'
  : `Usada en ${p.usos} ${p.usos === 1 ? 'informe' : 'informes'} (${p.firmados} ${p.firmados === 1 ? 'firmado' : 'firmados'})${p.ultimoUso ? `, la última ${hace(p.ultimoUso)}` : ''}`;
/** Corto, para la tarjeta y la tabla: «12 usos · variante ligada». */
export const usoCorto = (p: PlantillaAdminPacs) => [p.usos ? `${p.usos} ${p.usos === 1 ? 'uso' : 'usos'}` : 'Sin usar', p.pareja && 'variante ligada'].filter(Boolean).join(' · ');
