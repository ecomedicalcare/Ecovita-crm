import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AjustesTurnos, ClaveTurnos, DatosTurnos } from '@ecovita/shared';
import * as api from '../api';

/** Borrador de la pantalla de turnos: se guarda con el mismo «Guardar configuración» de Horarios (un solo formulario en el CRM). */
export function useBorradorTv(d: DatosTurnos | undefined, recargar: () => void) {
  const [aj, setAj] = useState<AjustesTurnos | null>(null);
  const base = useRef<DatosTurnos | null>(null), recien = useRef(false);
  const cargar = useCallback((x: DatosTurnos) => { base.current = x; setAj(x.ajustes); }, []);
  useEffect(() => { if (d && (!aj || (recien.current && d !== base.current))) { recien.current = false; cargar(d); } }, [d, aj, cargar]);
  const cambios = useMemo(() => (!aj || !base.current ? [] : (Object.keys(aj) as ClaveTurnos[]).filter((k) => aj[k] !== base.current!.ajustes[k])), [aj]);
  const poner = <K extends ClaveTurnos>(k: K, v: AjustesTurnos[K]) => setAj((a) => (a ? { ...a, [k]: v } : a));
  const descartar = () => { if (base.current) setAj(base.current.ajustes); };
  /** Devuelve el mensaje o null si no había cambios; los errores los muestra quien llama. */
  const guardar = async () => {
    if (!aj || !cambios.length) return null;
    const r = await api.guardarTurnos(Object.fromEntries(cambios.map((k) => [k, aj[k]])));
    recien.current = true; recargar();
    return r.mensaje;
  };
  return { aj, cambios, poner, descartar, guardar };
}
export type BorradorTv = ReturnType<typeof useBorradorTv>;
