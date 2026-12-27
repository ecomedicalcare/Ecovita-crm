import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { Icono } from '@/kit';
import { cn } from '@/lib/utils';
import { BOTON_CAB } from './clases';
import { usePreferencias } from './usePreferencias';

/** La ventana se descarga al abrirla la primera vez: no pesa en la carga inicial del CRM. */
const ModalPersonalizar = lazy(() => import('../personalizar/ModalPersonalizar').then((m) => ({ default: m.ModalPersonalizar })));

/**
 * Abre Personalizar desde el menú de la cuenta (en el celular el botón no está en el encabezado, app-1). `volverA` es
 * el botón que recibe el foco al cerrar: el del menú ya no existe y el foco caía en la página (MAR-010).
 */
export const abrirPersonalizar = (volverA?: HTMLElement | null) =>
  window.dispatchEvent(new CustomEvent<HTMLElement | null>('eco:personalizar', { detail: volverA ?? null }));

/**
 * Botón «Personalizar» del encabezado (ícono de paleta) que abre el modal «Personalizar apariencia» (antes era un panel
 * lateral). Las preferencias se guardan en el usuario (usePreferencias) y se ven en vivo.
 */
export function Personalizar() {
  const { prefs, cambiar, restablecer, reemplazar } = usePreferencias();
  const [abierto, setAbierto] = useState(false), [usado, setUsado] = useState(false);
  const volverA = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const abrir = (e: Event) => { volverA.current = (e as CustomEvent<HTMLElement | null>).detail; setUsado(true); setAbierto(true); };
    window.addEventListener('eco:personalizar', abrir);
    return () => window.removeEventListener('eco:personalizar', abrir);
  }, []);
  const cerrar = () => {
    setAbierto(false);
    const el = volverA.current;
    volverA.current = null;
    // Después de que el Modal devuelva el foco: si quedó en la página, va al botón de la cuenta
    if (el) requestAnimationFrame(() => { if (document.activeElement === document.body && el.isConnected) el.focus(); });
  };
  return (
    <>
      <button className={cn(BOTON_CAB, 'crm-header-notif-btn crm-prefs-btn max-md:hidden animable:transition animable:duration-300 animable:ease-rebote animable:hover:scale-110 aria-expanded:bg-accent aria-expanded:text-foreground ')} id="crmPrefsBtn" type="button" title="Personalizar apariencia" aria-label="Personalizar la apariencia"
        aria-haspopup="dialog" aria-expanded={abierto} onClick={() => { setUsado(true); setAbierto(true); }}>
        <Icono n="palette" />
      </button>
      {usado && <Suspense fallback={null}><ModalPersonalizar abierto={abierto} onCerrar={cerrar} prefs={prefs} cambiar={cambiar} restablecer={restablecer} reemplazar={reemplazar} /></Suspense>}
    </>
  );
}
