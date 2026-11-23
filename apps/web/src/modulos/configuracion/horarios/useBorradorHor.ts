import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { DatosHorarios, FeriadoCfg, HorarioDiaCfg, ParamAgenda } from '@ecovita/shared';
import { toast } from '@/kit';
import * as api from '../api';

/**
 * Borrador de Horarios (configuracion-horarios.js + el formulario único de la pestaña): la semana, los parámetros y
 * los feriados se editan en memoria y se guardan juntos («Guardar configuración»). La semana tiene su propio
 * «Deshacer» (pila de 40 pasos), como en el CRM. Feriados: apagar, marcar para borrar y agregar quedan pendientes.
 */
export type FerB = FeriadoCfg & { uid: string; borrar?: boolean };
export const aMin = (v: string) => { const m = /^(\d{1,2}):(\d{2})/.exec(v); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
export const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
export const hora = (m: number) => { const h = Math.floor(m / 60); return `${h % 12 || 12}:${String(m % 60).padStart(2, '0')} ${h >= 12 ? 'p. m.' : 'a. m.'}`; };
export const fmtH = (m: number) => { const x = Math.max(0, Math.round(m)), h = Math.floor(x / 60), r = x % 60; return `${h} h${r ? ` ${r} min` : ''}`; };
/** Día leído como en dia(): la pausa solo cuenta si va en orden y cabe en el horario. */
export function leerDia(d: HorarioDiaCfg) {
  const a = aMin(d.inicio), b = aMin(d.fin), pa = aMin(d.pausaInicio), pb = aMin(d.pausaFin);
  const pausa: [number, number] | null = pa !== null && pb !== null && pb > pa && a !== null && b !== null && pa >= a && pb <= b ? [pa, pb] : null;
  return { on: d.activo, a, b, pausa, max: d.max, ok: a !== null && b !== null && b > a };
}
export const minutosDia = (d: HorarioDiaCfg) => { const x = leerDia(d); return x.on && x.ok ? x.b! - x.a! - (x.pausa ? x.pausa[1] - x.pausa[0] : 0) : 0; };

export function useBorradorHor(d: DatosHorarios | undefined, recargar: () => void) {
  const [dias, setDias] = useState<HorarioDiaCfg[] | null>(null);
  const [params, setParams] = useState<Record<ParamAgenda, number> | null>(null);
  const [fer, setFer] = useState<FerB[]>([]);
  const [pila, setPila] = useState<HorarioDiaCfg[][]>([]);
  const [guardando, setGuardando] = useState(false);
  const base = useRef<DatosHorarios | null>(null), n = useRef(0), recien = useRef(false);

  const cargar = useCallback((x: DatosHorarios) => {
    base.current = x; setDias(x.dias); setParams(x.params); setPila([]);
    setFer(x.feriados.map((f) => ({ ...f, uid: `f${n.current++}` })));
  }, []);
  // Al llegar lo recién guardado se vuelve a cargar todo (antes de eso, el borrador sigue con lo de antes)
  useEffect(() => {
    if (d && (!dias || (recien.current && d !== base.current))) { recien.current = false; cargar(d); }
  }, [d, dias, cargar]);

  const cambios = useMemo(() => {
    const b = base.current;
    if (!b || !dias || !params) return { dias: false, params: [] as ParamAgenda[], fer: 0, total: 0 };
    const cd = JSON.stringify(dias) !== JSON.stringify(b.dias);
    const cp = (Object.keys(params) as ParamAgenda[]).filter((k) => params[k] !== b.params[k]);
    const cf = fer.filter((f) => f.id === 0 || f.borrar || b.feriados.find((x) => x.id === f.id)?.activo !== f.activo).length;
    return { dias: cd, params: cp, fer: cf, total: dias.filter((x, i) => JSON.stringify(x) !== JSON.stringify(b.dias[i])).length + cp.length + cf };
  }, [dias, params, fer]);

  useEffect(() => {
    if (!cambios.total) return;
    const aviso = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', aviso);
    return () => window.removeEventListener('beforeunload', aviso);
  }, [cambios.total]);

  /** Guarda el paso para «Deshacer» y cambia un día. */
  const paso = () => { if (dias) setPila((p) => [...p.slice(-39), dias]); };
  const ponerDia = (dia: number, c: Partial<HorarioDiaCfg>, conPaso = true) => {
    if (conPaso) paso();
    setDias((l) => l && l.map((x) => (x.dia === dia ? { ...x, ...c } : x)));
  };
  const deshacer = () => setPila((p) => { const u = p[p.length - 1]; if (u) setDias(u); return p.slice(0, -1); });
  /** «Copiar el lunes a los días activos»: apertura, cierre, pausa y máximo. */
  const copiarLunes = () => {
    if (!dias) return;
    paso();
    const l = dias[0]!;
    setDias(dias.map((x) => (x.dia === 1 || !x.activo ? x : { ...x, inicio: l.inicio, fin: l.fin, pausaInicio: l.pausaInicio, pausaFin: l.pausaFin, max: l.max })));
  };
  const ponerParam = (k: ParamAgenda, v: number) => setParams((p) => p && { ...p, [k]: v });
  const agregarFer = (f: Omit<FeriadoCfg, 'id' | 'activo'>) => setFer((l) => {
    const ya = l.find((x) => x.fecha === f.fecha && !x.borrar);
    if (ya) return l.map((x) => (x === ya ? { ...x, ...f, activo: true } : x));
    return [...l, { ...f, id: 0, activo: true, uid: `f${n.current++}` }].sort((a, b) => a.fecha.localeCompare(b.fecha));
  });
  const ponerFer = (uid: string, c: Partial<FerB>) => setFer((l) => (c.borrar && l.find((x) => x.uid === uid)?.id === 0 ? l.filter((x) => x.uid !== uid) : l.map((x) => (x.uid === uid ? { ...x, ...c } : x))));

  const descartar = () => { if (base.current) cargar(base.current); };
  const guardar = async () => {
    if (!dias || !params || !cambios.total || guardando) return;
    setGuardando(true);
    try {
      const b = base.current!;
      const r = await api.guardarHorarios({
        ...(cambios.dias && { dias }), ...(cambios.params.length && { params: Object.fromEntries(cambios.params.map((k) => [k, params[k]])) }),
        feriados: { borrar: fer.filter((f) => f.borrar && f.id).map((f) => f.id), nuevos: fer.filter((f) => f.id === 0).map(({ fecha, nombre, tipo, cierre }) => ({ fecha, nombre, tipo, cierre })),
          cambios: fer.filter((f) => f.id && !f.borrar && b.feriados.find((x) => x.id === f.id)?.activo !== f.activo).map((f) => ({ id: f.id, activo: f.activo })) },
      });
      toast('ok', r.mensaje);
      recien.current = true; recargar();
    } catch (e) { toast('error', (e as Error).message || 'No se pudo guardar.'); }
    finally { setGuardando(false); }
  };
  return { dias, params, fer, pila, cambios, guardando, ponerDia, deshacer, copiarLunes, ponerParam, agregarFer, ponerFer, descartar, guardar };
}
export type BorradorHor = ReturnType<typeof useBorradorHor>;
