import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { DatosSeccionCfg } from '@ecovita/shared';
import { Boton, Vacio, toast } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import * as api from '../api';

/**
 * Borrador común de una sección de ajustes (Historia Clínica, Nota de Evolución…): carga, cuenta los cambios, avisa al
 * salir, Ctrl+S y la barra fija «N cambios sin guardar · Descartar · Guardar <sección>», como el «Guardar» de cada pestaña del CRM.
 */
export function useSeccion(tab: string) {
  const { datos: d, error, recargar } = useConsulta(api.claveSeccion(tab), () => api.seccion(tab), { mantener: true });
  const [aj, setAj] = useState<Record<string, unknown> | null>(null);
  const [guardando, setGuardando] = useState(false);
  const base = useRef<DatosSeccionCfg | null>(null), recien = useRef(false);
  const cargar = useCallback((x: DatosSeccionCfg) => { base.current = x; setAj(x.ajustes); }, []);
  useEffect(() => { if (d && (!aj || (recien.current && d !== base.current))) { recien.current = false; cargar(d); } }, [d, aj, cargar]);
  const cambios = useMemo(() => (!aj || !base.current ? [] : Object.keys(aj).filter((k) => JSON.stringify(aj[k]) !== JSON.stringify(base.current!.ajustes[k]))), [aj]);
  useEffect(() => {
    if (!cambios.length) return;
    const aviso = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', aviso);
    return () => window.removeEventListener('beforeunload', aviso);
  }, [cambios.length]);
  const poner = (k: string, v: unknown) => setAj((a) => (a ? { ...a, [k]: v } : a));
  const descartar = () => { if (base.current) setAj(base.current.ajustes); };
  const guardar = async () => {
    if (!aj || !cambios.length || guardando) return;
    setGuardando(true);
    try { toast('ok', (await api.guardarSeccion(tab, Object.fromEntries(cambios.map((k) => [k, aj[k]])))).mensaje); recien.current = true; recargar(); }
    catch (e) { toast('error', (e as Error).message || 'No se pudo guardar.'); }
    finally { setGuardando(false); }
  };
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's' && cambios.length) { e.preventDefault(); void guardar(); } };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });
  const b = <T,>(k: string) => aj?.[k] as T;
  return { d, error, aj, cambios, guardando, poner, descartar, guardar, b };
}
export type Seccion = ReturnType<typeof useSeccion>;

/** Carga, error y la barra fija de guardar alrededor de la vista de la sección. */
export function MarcoSeccion({ s, titulo, children }: { s: Seccion; titulo: string; children: () => ReactNode }) {
  if (s.error && !s.d) return <Vacio icono="triangle-alert" error titulo="No se pudo cargar" detalle={String(s.error)} />;
  if (!s.d || !s.aj) return <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>;
  return (
    <>
      {children()}
      <small className="cfg-hint">{s.d.ultimo ? `Último cambio: ${s.d.ultimo.fecha}${s.d.ultimo.por ? ` · ${s.d.ultimo.por}` : ''}` : 'Sin cambios registrados desde Ecognia'}</small>
      {s.cambios.length > 0 && (
        <div className="ck-barra-fija cfg-guardar" role="region" aria-label="Cambios sin guardar">
          <span><i className="cfg-guardar__punto" /> {s.cambios.length === 1 ? '1 cambio sin guardar' : `${s.cambios.length} cambios sin guardar`}</span>
          <Boton variante="ghost" tamano="sm" icono="undo-2" onClick={s.descartar} disabled={s.guardando}>Descartar</Boton>
          <Boton variante="primary" tamano="sm" icono="save" ocupado={s.guardando} onClick={() => void s.guardar()}>Guardar {titulo}</Boton>
        </div>)}
    </>
  );
}
