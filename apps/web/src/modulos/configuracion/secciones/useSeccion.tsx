import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { DatosSeccionCfg } from '@ecovita/shared';
import { Boton, Cargando, Vacio, toast } from '@/kit';
import { AYUDA } from '../clases';
import { BarraCambios, textoCambios } from '../BarraCambios';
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
  // `vuelta` sube al descartar: las vistas con estado propio (frases de la nota) se rehacen desde lo guardado
  const [vuelta, setVuelta] = useState(0);
  const descartar = () => { if (base.current) { setAj(base.current.ajustes); setVuelta((n) => n + 1); } };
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
  return { d, error, aj, cambios, guardando, poner, descartar, guardar, b, recargar, vuelta };
}
export type Seccion = ReturnType<typeof useSeccion>;

/** Carga, error y la barra fija de guardar alrededor de la vista de la sección. */
export function MarcoSeccion({ s, titulo, children }: { s: Seccion; titulo: string; children: () => ReactNode }) {
  if (s.error && !s.d) return <Vacio icono="triangle-alert" error titulo="No se pudo cargar esta sección" detalle="Revisa la conexión y vuelve a intentarlo." extra={<Boton icono="refresh-cw" onClick={() => s.recargar()}>Reintentar</Boton>} />;
  if (!s.d || !s.aj) return <Cargando />;
  return (
    <>
      {children()}
      <small className={AYUDA}>{s.d.ultimo ? `Último cambio: ${s.d.ultimo.fecha}${s.d.ultimo.por ? ` · ${s.d.ultimo.por}` : ''}` : 'Sin cambios registrados desde Ecognia'}</small>
      {s.cambios.length > 0 && (
        <BarraCambios texto={textoCambios(s.cambios.length)}>
          <Boton variante="ghost" tamano="sm" icono="undo-2" onClick={s.descartar} disabled={s.guardando}>Descartar</Boton>
          <Boton variante="primary" tamano="sm" icono="save" ocupado={s.guardando} onClick={() => void s.guardar()}>Guardar ajustes de {titulo}</Boton>
        </BarraCambios>)}
    </>
  );
}
