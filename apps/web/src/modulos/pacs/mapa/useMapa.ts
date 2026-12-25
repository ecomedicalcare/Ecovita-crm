import { avancePaso, recorridoMapa, segmentoMapa, type DatosMapa, type HallazgoMapa, type LadoMapa, type MapaPacs, type PasoMapa, type RespMapaPacs } from '@ecovita/shared';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from '@/kit';
import { ErrorApi } from '@/lib/api';
import { leerConsulta, ponerConsulta } from '@/lib/consulta';
import * as m from './api';

export type EstadoGuardado = 'listo' | 'cambios' | 'guardando' | 'error' | 'conflicto';
let n = 0;
const nuevoId = () => `h${Date.now().toString(36)}${(n++).toString(36)}`;

/**
 * map-2a · estado de la pantalla del mapa: los datos, el paso del recorrido, el vaso elegido y el autoguardado (1,2 s
 * después del último cambio, con `base` para no pisar otra pestaña). Un hallazgo por segmento y lado; las perforantes
 * se repiten. Marcar «Normal» en un vaso lo deja como normal sin hallazgo (sale normal en el informe).
 */
export function useMapa(estudioId: number, mapa: MapaPacs, editable: boolean) {
  const [datos, setDatos] = useState<DatosMapa>(mapa.datos);
  const [guardado, setGuardado] = useState<EstadoGuardado>('listo');
  const base = useRef(mapa.actualizado), pendiente = useRef<DatosMapa | null>(null), reloj = useRef<number>(0);
  const pasos = useMemo(() => recorridoMapa(datos.region, datos.sistemas, !!datos.fistula), [datos.region, datos.sistemas, datos.fistula]);
  const [iPaso, setIPaso] = useState(0);
  const paso: PasoMapa = pasos[Math.min(iPaso, pasos.length - 1)] ?? { etapa: 'conclusion', t: 'Conclusión', lado: 'U', segmentos: [] };
  const [elegido, setElegido] = useState<string | null>(null);

  const guardar = useCallback(async (registrar = false) => {
    window.clearTimeout(reloj.current);
    const d = pendiente.current;
    if (!d && !registrar) return true;
    setGuardado('guardando');
    try {
      const r = await m.guardarMapa(estudioId, d ?? datos, base.current, registrar);
      base.current = r.base;
      // La consulta del mapa queda al día: al volver a la pantalla no se abre con datos viejos (ni da un falso conflicto).
      const k = m.claveMapa(estudioId), c = leerConsulta<RespMapaPacs>(k);
      if (c?.mapa) ponerConsulta<RespMapaPacs>(k, { ...c, mapa: { ...c.mapa, datos: d ?? datos, actualizado: r.base } });
      if (pendiente.current === d) pendiente.current = null;
      setGuardado(pendiente.current ? 'cambios' : 'listo');
      return true;
    } catch (e) {
      const conflicto = e instanceof ErrorApi && e.codigo === 'conflicto';
      setGuardado(conflicto ? 'conflicto' : 'error');
      toast('error', (e as Error).message);
      return false;
    }
  }, [estudioId, datos]);

  const cambiar = useCallback((fn: (d: DatosMapa) => DatosMapa) => {
    if (!editable) return;
    setDatos((d) => {
      const nd = fn(d);
      pendiente.current = nd;
      return nd;
    });
    setGuardado('cambios');
    window.clearTimeout(reloj.current);
    reloj.current = window.setTimeout(() => void guardar(), 1200);
  }, [editable, guardar]);
  useEffect(() => () => window.clearTimeout(reloj.current), []);
  useEffect(() => {
    const salir = (e: BeforeUnloadEvent) => { if (pendiente.current) e.preventDefault(); };
    window.addEventListener('beforeunload', salir);
    return () => window.removeEventListener('beforeunload', salir);
  }, []);

  const clave = (seg: string, lado: LadoMapa) => `${seg}|${lado}`;
  /** Hallazgo de un vaso (el primero, para los que no se repiten). */
  const hallazgo = (seg: string, lado: LadoMapa) => datos.hallazgos.find((h) => h.seg === seg && h.lado === lado);
  const ponerHallazgo = (h: HallazgoMapa) => cambiar((d) => ({
    ...d, normales: d.normales.filter((x) => x !== clave(h.seg, h.lado)),
    hallazgos: d.hallazgos.some((x) => x.id === h.id) ? d.hallazgos.map((x) => (x.id === h.id ? h : x)) : [...d.hallazgos, h],
  }));
  const quitarHallazgo = (id: string) => cambiar((d) => ({ ...d, hallazgos: d.hallazgos.filter((x) => x.id !== id) }));
  /** «Normal» en un vaso: sin hallazgo y contado como revisado. */
  const marcarNormal = (seg: string, lado: LadoMapa) => cambiar((d) => ({
    ...d, hallazgos: d.hallazgos.filter((x) => !(x.seg === seg && x.lado === lado && !segmentoMapa(seg)?.multiple)),
    normales: [...new Set([...d.normales, clave(seg, lado)])],
  }));
  /** Estado nuevo para un vaso: crea su hallazgo o cambia el que tiene. */
  const marcarEstado = (seg: string, lado: LadoMapa, estado: string) => {
    if (estado === 'normal') return marcarNormal(seg, lado);
    const h = hallazgo(seg, lado);
    ponerHallazgo(h ? { ...h, estado } : { id: nuevoId(), seg, lado, estado });
  };
  const agregarPerforante = (lado: LadoMapa) => {
    const h: HallazgoMapa = { id: nuevoId(), seg: 'mi-perf', lado, estado: 'reflujo' };
    ponerHallazgo(h);
    return h.id;
  };
  /** «Resto de la etapa normal»: los vasos del paso sin hallazgo quedan revisados. */
  const restoNormal = () => cambiar((d) => ({
    ...d, normales: [...new Set([...d.normales, ...paso.segmentos.filter((k) => !d.hallazgos.some((h) => h.seg === k && h.lado === paso.lado)).map((k) => clave(k, paso.lado))])],
  }));
  const irPaso = (i: number) => { setIPaso(Math.max(0, Math.min(pasos.length - 1, i))); setElegido(null); };
  /** D/I: el mismo paso en el otro lado. */
  const irLado = (lado: LadoMapa) => {
    const i = pasos.findIndex((p) => p.etapa === paso.etapa && p.lado === lado);
    if (i >= 0) irPaso(i);
  };
  const elegirVaso = (seg: string, lado: LadoMapa) => {
    const s = segmentoMapa(seg);
    const i = pasos.findIndex((p) => p.lado === lado && p.etapa === s?.etapa);
    if (i < 0) return;
    if (i !== iPaso) setIPaso(i);
    setElegido(seg);
  };
  const avance = (p: PasoMapa) => avancePaso(p, datos);

  return { datos, cambiar, guardado, guardar, pasos, paso, iPaso, irPaso, irLado, elegido, setElegido, elegirVaso, hallazgo, ponerHallazgo,
    quitarHallazgo, marcarEstado, marcarNormal, agregarPerforante, restoNormal, avance, editable };
}
export type Mapa = ReturnType<typeof useMapa>;
