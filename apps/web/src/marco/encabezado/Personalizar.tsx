import { Suspense, lazy, useState } from 'react';
import { Icono } from '@/kit';
import { cn } from '@/lib/utils';
import { BOTON_CAB } from './clases';
import { usePreferencias } from './usePreferencias';

/** La ventana se descarga al abrirla la primera vez: no pesa en la carga inicial del CRM. */
const ModalPersonalizar = lazy(() => import('../personalizar/ModalPersonalizar').then((m) => ({ default: m.ModalPersonalizar })));

/**
 * Botón «Personalizar» del encabezado (ícono de paleta) que abre el modal «Personalizar apariencia» (antes era un panel
 * lateral). Las preferencias se guardan en el usuario (usePreferencias) y se ven en vivo.
 */
export function Personalizar() {
  const { prefs, cambiar, restablecer, reemplazar } = usePreferencias();
  const [abierto, setAbierto] = useState(false), [usado, setUsado] = useState(false);
  return (
    <>
      <button className={cn(BOTON_CAB, 'crm-header-notif-btn crm-prefs-btn animable:transition animable:duration-300 animable:ease-rebote animable:hover:scale-110 aria-expanded:bg-accent aria-expanded:text-foreground ')} id="crmPrefsBtn" type="button" title="Personalizar apariencia" aria-label="Personalizar la apariencia del CRM"
        aria-haspopup="dialog" aria-expanded={abierto} onClick={() => { setUsado(true); setAbierto(true); }}>
        <Icono n="palette" />
      </button>
      {usado && <Suspense fallback={null}><ModalPersonalizar abierto={abierto} onCerrar={() => setAbierto(false)} prefs={prefs} cambiar={cambiar} restablecer={restablecer} reemplazar={reemplazar} /></Suspense>}
    </>
  );
}
