import { useEffect, useRef } from 'react';

/** Avisos entre los menús ⋮ y la página (abrir el detalle, el correo, el asistente o el ZIP sin pasar props por todos lados). */
export interface EventosDl {
  detalle: number; correo: { id: number; email: string }; nuevo: { paciente: { id: number; nombre_completo: string } | null };
  zip: { ids: number[] | null }; quitarSel: number[];
}
const bus = new EventTarget();
export const emitir = <K extends keyof EventosDl>(k: K, d: EventosDl[K]) => bus.dispatchEvent(new CustomEvent(k, { detail: d }));
export function useEvento<K extends keyof EventosDl>(k: K, fn: (d: EventosDl[K]) => void) {
  const r = useRef(fn); r.current = fn;
  useEffect(() => { const h = (e: Event) => r.current((e as CustomEvent<EventosDl[K]>).detail); bus.addEventListener(k, h); return () => bus.removeEventListener(k, h); }, [k]);
}
/** Enlaces a la pantalla de ver y firmar (consentimiento_informado.php). */
export const urlDoc = (id: number, paciente = false) => `/medico-legales/${id}${paciente ? '?modo=paciente' : ''}`;
