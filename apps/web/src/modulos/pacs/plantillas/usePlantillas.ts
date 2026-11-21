import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { MODALIDADES_PACS, type CategoriaPacs, type DatosPlantillasPacs, type ModalidadPacs, type PlantillaAdminPacs } from '@ecovita/shared';
import { sinTildes } from './util';

/**
 * Filtros y agrupación del administrador de plantillas. Los filtros viven en la URL (?modalidad, q, cat, clas, estado:
 * se puede volver atrás y compartir). La lista se agrupa por TIPO DE ESTUDIO —como las ve el médico en «Plantillas
 * rápidas» del informe—, con las Normales antes que las Patológicas y el orden propio dentro de cada grupo.
 */
export interface Filtros { modalidad: ModalidadPacs; q: string; cat: string; tipo: string; clas: 'todas' | 'normal' | 'patologica'; estado: '' | '1' | '0'; pag: number }
export interface Grupo { tipo: string; cat: CategoriaPacs | null; plantillas: PlantillaAdminPacs[] }
export const SIN_TIPO = 'Sin tipo de estudio';

export function useFiltros() {
  const [sp, setSp] = useSearchParams();
  const m = (sp.get('modalidad') ?? '').toUpperCase();
  const f: Filtros = { modalidad: ((MODALIDADES_PACS as readonly string[]).includes(m) ? m : 'ECO') as ModalidadPacs, q: sp.get('q') ?? '', cat: sp.get('cat') ?? '', tipo: sp.get('tipo') ?? '', pag: Math.max(1, Number(sp.get('pag')) || 1),
    clas: (['normal', 'patologica'].includes(sp.get('clas') ?? '') ? sp.get('clas') : 'todas') as Filtros['clas'], estado: (['1', '0'].includes(sp.get('estado') ?? '') ? sp.get('estado') : '') as Filtros['estado'] };
  const poner = (o: Partial<Filtros>) => {
    const n = { ...f, pag: 1, ...o }, x = new URLSearchParams();
    x.set('modalidad', n.modalidad); if (n.q) x.set('q', n.q); if (n.cat) x.set('cat', n.cat); if (n.tipo) x.set('tipo', n.tipo); if (n.pag > 1) x.set('pag', String(n.pag)); if (n.clas !== 'todas') x.set('clas', n.clas); if (n.estado) x.set('estado', n.estado);
    setSp(x, { replace: true });
  };
  const limpiar = () => poner({ q: '', cat: '', tipo: '', clas: 'todas', estado: '' });
  const hayFiltros = !!(f.q || f.cat || f.tipo || f.clas !== 'todas' || f.estado);
  return { f, poner, limpiar, hayFiltros };
}

/** Plantillas ordenadas de una modalidad, agrupadas por tipo (todas, sin filtros: sirve para el orden). */
export const ordenadas = (d: DatosPlantillasPacs, m: string) => d.plantillas.filter((p) => p.modalidad === m)
  .sort((a, b) => (a.clasificacion === b.clasificacion ? 0 : a.clasificacion === 'normal' ? -1 : 1) || a.orden - b.orden || a.nombre.localeCompare(b.nombre, 'es'));
export const catDe = (d: DatosPlantillasPacs, m: string, tipo: string) => d.tipoCat[m]?.[tipo] ?? 0;

export function useGrupos(d: DatosPlantillasPacs | undefined, f: Filtros) {
  return useMemo(() => {
    if (!d) return { grupos: [] as Grupo[], total: 0, visibles: 0, cats: [] as CategoriaPacs[], conteo: {} as Record<string, number> };
    const cats = d.categorias.filter((c) => c.modalidad === f.modalidad), q = sinTildes(f.q.trim());
    const todas = ordenadas(d, f.modalidad);
    const vis = todas.filter((p) => (!q || sinTildes(`${p.nombre} ${p.tipo} ${p.hallazgos} ${p.conclusion}`.replace(/<[^>]*>/g, ' ')).includes(q))
      && (f.clas === 'todas' || p.clasificacion === f.clas) && (!f.estado || p.activa === (f.estado === '1'))
      && (!f.cat || String(catDe(d, f.modalidad, p.tipo)) === f.cat) && (!f.tipo || (p.tipo || '') === f.tipo));
    const mapa = new Map<string, PlantillaAdminPacs[]>();
    for (const p of vis) { const k = p.tipo || SIN_TIPO; mapa.set(k, [...(mapa.get(k) ?? []), p]); }
    const grupos: Grupo[] = [...mapa.entries()].map(([tipo, plantillas]) => ({ tipo, plantillas, cat: cats.find((c) => c.id === catDe(d, f.modalidad, tipo === SIN_TIPO ? '' : tipo)) ?? null }))
      .sort((a, b) => (a.tipo === SIN_TIPO ? 1 : b.tipo === SIN_TIPO ? -1 : a.tipo.localeCompare(b.tipo, 'es')));
    const conteo = Object.fromEntries(MODALIDADES_PACS.map((m) => [m, d.plantillas.filter((p) => p.modalidad === m).length]));
    return { grupos, total: todas.length, visibles: vis.length, cats, conteo };
  }, [d, f.modalidad, f.q, f.cat, f.clas, f.estado, f.tipo]);
}

/** Orden nuevo de la modalidad al subir o bajar una plantilla dentro de su tipo de estudio. */
export function moverEnTipo(d: DatosPlantillasPacs, m: string, id: number, paso: -1 | 1): number[] | null {
  const todas = ordenadas(d, m), p = todas.find((x) => x.id === id);
  if (!p) return null;
  const grupo = todas.filter((x) => x.tipo === p.tipo && x.clasificacion === p.clasificacion), i = grupo.indexOf(p), j = i + paso;
  if (j < 0 || j >= grupo.length) return null;
  const otro = grupo[j]!, ids = todas.map((x) => x.id), a = ids.indexOf(p.id), b = ids.indexOf(otro.id);
  [ids[a], ids[b]] = [ids[b]!, ids[a]!];
  return ids;
}
