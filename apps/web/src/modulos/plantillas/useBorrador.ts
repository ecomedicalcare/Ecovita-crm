import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AjustesIm, ClaveAjusteIm, DatosPlantillasIm, PlantillaIm, PlantillaImGuardar } from '@ecovita/shared';
import { toast } from '@/kit';
import { guardar as guardarApi } from './api';

/**
 * Borrador de Indicación médica (lo que en el CRM hacían el formulario y P de configuracion-indicaciones.js): los
 * ajustes y la lista de plantillas se editan en memoria, se cuentan los cambios sin guardar y se guardan juntos con
 * un solo botón. Al salir con cambios, el navegador pregunta.
 */
export type PlantillaB = PlantillaIm & { uid: string; borrar: boolean };
export const PALETA = ['#0284c7', '#2563eb', '#4f46e5', '#7c3aed', '#c026d3', '#db2777', '#e11d48', '#dc2626', '#ea580c', '#d97706', '#65a30d', '#059669', '#0d9488', '#0891b2', '#475569', '#1e293b'];

const aLista = (ps: PlantillaIm[]): PlantillaB[] =>
  ps.map((p, i) => ({ ...p, uid: `p${i}`, borrar: false })).sort((a, b) => Number(a.tipo === 'sistema') - Number(b.tipo === 'sistema') || a.orden - b.orden);
/** Lo que viaja al guardar (orden = posición en la lista; las del sistema siempre al final). */
const serial = (ps: PlantillaB[]): PlantillaImGuardar[] => {
  let o = 0;
  return ps.map((p) => ({ id: p.id, clave: p.clave, nombre: p.nombre, icono: p.icono, texto: p.texto, color: p.color, simbolo: p.simbolo, titulo: p.titulo,
    activo: p.activo, orden: p.tipo === 'sistema' ? 99 : ++o, ambito: p.ambito, borrar: p.borrar || undefined }));
};

export function useBorrador(d: DatosPlantillasIm | undefined) {
  const [aj, setAj] = useState<AjustesIm | null>(null);
  const [pls, setPls] = useState<PlantillaB[]>([]);
  const [sel, setSel] = useState('');
  const [guardando, setGuardando] = useState(false);
  const base = useRef<{ aj: string; pl: string } | null>(null);
  const n = useRef(0);

  const cargar = useCallback((x: DatosPlantillasIm) => {
    const l = aLista(x.plantillas);
    n.current = l.length;
    base.current = { aj: JSON.stringify(x.ajustes), pl: JSON.stringify(serial(l)) };
    setAj(x.ajustes); setPls(l);
    setSel((s) => (l.some((p) => p.uid === s) ? s : (l.find((p) => p.tipo !== 'sistema') ?? l[0])?.uid ?? ''));
  }, []);
  useEffect(() => { if (d && !aj) cargar(d); }, [d, aj, cargar]);

  const cambiosAj = useMemo(() => {
    if (!aj || !base.current) return [] as ClaveAjusteIm[];
    const b = JSON.parse(base.current.aj) as AjustesIm;
    return (Object.keys(aj) as ClaveAjusteIm[]).filter((k) => aj[k] !== b[k]);
  }, [aj]);
  const plSucio = !!base.current && JSON.stringify(serial(pls)) !== base.current.pl;
  const cambios = cambiosAj.length + (plSucio ? 1 : 0);

  useEffect(() => {
    if (!cambios) return;
    const aviso = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', aviso);
    return () => window.removeEventListener('beforeunload', aviso);
  }, [cambios]);

  const poner = <K extends ClaveAjusteIm>(k: K, v: AjustesIm[K]) => setAj((a) => (a ? { ...a, [k]: v } : a));
  const actual = pls.find((p) => p.uid === sel && !p.borrar) ?? pls.find((p) => !p.borrar);
  const editar = (cambio: Partial<PlantillaB>) => setPls((l) => l.map((p) => (p.uid === actual?.uid ? { ...p, ...cambio } : p)));
  const nuevoUid = () => `p${n.current++}`;

  const nueva = () => {
    const c: PlantillaB = { uid: nuevoUid(), id: 0, clave: '', tipo: 'propia', nombre: '', icono: '📋', ico: 'clipboard-list', texto: '', orden: 0, activo: true,
      color: PALETA[(n.current * 5) % PALETA.length]!, simbolo: 'Ix', titulo: 'Indicación Médica', prefijo: 'IM', ambito: 'recetas', def: null, borrar: false };
    setPls((l) => { const i = l.findIndex((p) => p.tipo === 'sistema'); const x = [...l]; x.splice(i < 0 ? x.length : i, 0, c); return x; });
    setSel(c.uid);
  };
  const duplicar = () => {
    if (!actual || actual.tipo === 'sistema') return;
    const c: PlantillaB = { ...actual, uid: nuevoUid(), id: 0, clave: '', tipo: 'propia', nombre: `${actual.nombre || 'Plantilla'} (copia)`, activo: true, def: null, prefijo: 'IM', ambito: 'recetas' };
    setPls((l) => { const x = [...l]; x.splice(x.indexOf(actual) + 1, 0, c); return x; });
    setSel(c.uid);
  };
  /** «El de siempre»: color, símbolo y título de fábrica (y el texto y emoji en las de fábrica). */
  const deSiempre = () => {
    const f = actual?.def;
    if (!actual || !f) return;
    editar({ color: f.color, simbolo: f.simbolo, titulo: f.titulo, ...(actual.tipo === 'base' && { texto: f.texto, icono: f.icono }) });
  };
  const borrar = () => {
    if (!actual || actual.tipo !== 'propia') return;
    setPls((l) => {
      const x = l.map((p) => (p.uid === actual.uid ? { ...p, borrar: true } : p));
      const v = x.filter((p) => !p.borrar);
      setSel((v.find((p) => p.tipo !== 'sistema') ?? v[0])?.uid ?? '');
      return x;
    });
  };
  /** Sube o baja una plantilla (las del sistema no se mueven). */
  const mover = (uid: string, paso: number) => setPls((l) => {
    const v = l.filter((p) => p.tipo !== 'sistema' && !p.borrar), i = v.findIndex((p) => p.uid === uid), j = i + paso;
    if (i < 0 || j < 0 || j >= v.length) return l;
    const x = [...l], a = x.indexOf(v[i]!), b = x.indexOf(v[j]!);
    [x[a], x[b]] = [x[b]!, x[a]!];
    return x;
  });
  /** Arrastrar y soltar: deja «de» en el lugar de «a». */
  const soltar = (de: string, a: string) => setPls((l) => {
    if (de === a) return l;
    const x = [...l], i = x.findIndex((p) => p.uid === de);
    const [m] = x.splice(i, 1);
    const j = x.findIndex((p) => p.uid === a);
    x.splice(j + (i <= j ? 1 : 0), 0, m!);
    return x;
  });

  const descartar = () => { if (d) cargar(d); };
  /** Guarda ajustes y plantillas juntos; luego vuelve a leer lo guardado (traer) para que el borrador quede limpio. */
  const guardar = async (traer: () => Promise<DatosPlantillasIm>) => {
    if (!aj || !cambios || guardando) return;
    const malo = pls.find((p) => !p.borrar && p.tipo === 'propia' && !p.nombre.trim());
    if (malo) { setSel(malo.uid); toast('error', 'Ponle un nombre a la plantilla nueva antes de guardar.'); return; }
    setGuardando(true);
    try {
      const r = await guardarApi({ ajustes: Object.fromEntries(cambiosAj.map((k) => [k, aj[k]])), ...(plSucio && { plantillas: serial(pls) }) });
      toast('ok', r.msg);
      cargar(await traer());
    } catch (e) { toast('error', (e as Error).message || 'No se pudo guardar.'); }
    finally { setGuardando(false); }
  };

  return { aj, pls, actual, sel, setSel, cambios, cambiosAj, plSucio, guardando, poner, editar, nueva, duplicar, deSiempre, borrar, mover, soltar, descartar, guardar };
}
export type Borrador = ReturnType<typeof useBorrador>;
