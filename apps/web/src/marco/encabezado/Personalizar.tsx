import { useState } from 'react';
import { Icono } from '@/kit';
import { cn } from '@/lib/utils';
import { BOTON_CAB } from './clases';
import { ModalPersonalizar } from '../personalizar/ModalPersonalizar';
import { usePreferencias } from './usePreferencias';

/**
 * Botón «Personalizar» del encabezado (ícono de paleta) que abre el modal «Personalizar apariencia» (antes era un panel
 * lateral). Las preferencias se guardan en el usuario (usePreferencias) y se ven en vivo.
 */
export function Personalizar() {
  const { prefs, cambiar, restablecer, reemplazar } = usePreferencias();
  const [abierto, setAbierto] = useState(false);
  return (
    <>
      <button className={cn(BOTON_CAB, 'crm-header-notif-btn crm-prefs-btn animable:transition animable:duration-300 animable:ease-rebote animable:hover:scale-110 aria-expanded:bg-accent aria-expanded:text-primary dark:aria-expanded:text-primary-claro')} id="crmPrefsBtn" type="button" title="Personalizar apariencia" aria-label="Personalizar la apariencia del CRM"
        aria-haspopup="dialog" aria-expanded={abierto} onClick={() => setAbierto(true)}>
        <Icono n="palette" />
      </button>
      <ModalPersonalizar abierto={abierto} onCerrar={() => setAbierto(false)} prefs={prefs} cambiar={cambiar} restablecer={restablecer} reemplazar={reemplazar} />
    </>
  );
}
