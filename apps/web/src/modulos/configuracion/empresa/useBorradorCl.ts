import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AjustesClinica, ClaveClinica, DatosClinicaCfg } from '@ecovita/shared';
import { toast } from '@/kit';
import * as api from '../api';

/**
 * Borrador de Mi empresa (configuracion-clinica.js del CRM): los campos se editan en memoria, se cuentan los cambios
 * sin guardar («N cambios sin guardar») y se guardan juntos. Las imágenes se suben al elegirlas (como en el CRM, que
 * las mandaba con el formulario) y el sello de documentos legales se guarda al instante.
 */
export function useBorradorCl(d: DatosClinicaCfg | undefined, recargar: () => void) {
  const [aj, setAj] = useState<AjustesClinica | null>(null);
  const [guardando, setGuardando] = useState(false);
  const base = useRef<AjustesClinica | null>(null);

  const cargar = useCallback((x: DatosClinicaCfg) => { base.current = x.ajustes; setAj(x.ajustes); }, []);
  useEffect(() => { if (d && !aj) cargar(d); }, [d, aj, cargar]);

  const cambios = useMemo(() => {
    if (!aj || !base.current) return [] as ClaveClinica[];
    const b = base.current;
    return (Object.keys(aj) as ClaveClinica[]).filter((k) => aj[k] !== b[k] && !k.startsWith('clinic_sello_legal'));
  }, [aj]);

  useEffect(() => {
    if (!cambios.length) return;
    const aviso = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', aviso);
    return () => window.removeEventListener('beforeunload', aviso);
  }, [cambios.length]);

  const poner = <K extends ClaveClinica>(k: K, v: AjustesClinica[K]) => setAj((a) => (a ? { ...a, [k]: v } : a));
  const descartar = () => { if (base.current) setAj(base.current); };
  const guardar = async () => {
    if (!aj || !cambios.length || guardando) return;
    if (!aj.clinic_name.trim()) { toast('error', 'El nombre legal es obligatorio: aparece en facturas y documentos legales.'); return; }
    setGuardando(true);
    try {
      const r = await api.guardarClinica(Object.fromEntries(cambios.map((k) => [k, aj[k]])));
      toast('ok', r.mensaje);
      base.current = aj;
      setAj({ ...aj });
      recargar();
    } catch (e) { toast('error', (e as Error).message || 'No se pudo guardar.'); }
    finally { setGuardando(false); }
  };
  /** El sello de documentos legales se guarda al instante (configuracion-sello-legal.php). */
  const selloLegal = async (mostrar: boolean, mm: number) => {
    poner('clinic_sello_legal_mostrar', mostrar); poner('clinic_sello_legal_mm', mm);
    try { await api.selloLegal(mostrar, mm); base.current = base.current && { ...base.current, clinic_sello_legal_mostrar: mostrar, clinic_sello_legal_mm: mm }; }
    catch (e) { toast('error', (e as Error).message || 'No se pudo guardar el sello.'); }
  };
  return { aj, cambios, guardando, poner, descartar, guardar, selloLegal };
}
export type BorradorCl = ReturnType<typeof useBorradorCl>;
