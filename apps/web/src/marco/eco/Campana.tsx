import type { NovedadesEco } from '@ecovita/shared';
import { BotonIcono, toast } from '@/kit';
import { invalidar, ponerConsulta, useConsulta } from '@/lib/consulta';
import { cn } from '@/lib/utils';
import * as api from './api';
import { nombreEco, useNombreEco } from './identidad';

/** Enciende o apaga lo que Eco dice por su cuenta. Solo cambia para quien la toca. */
export async function encender(encendidos: boolean) {
  try {
    await api.ajustar(encendidos);
    ponerConsulta<NovedadesEco>(api.CLAVE_NOVEDADES, { encendidos, novedades: [] });
    if (encendidos) invalidar(api.CLAVE_NOVEDADES);
    // Quien apaga los avisos tampoco quiere el globito
    invalidar(api.CLAVE_GLOBO);
    toast('ok', encendidos ? `${nombreEco()} te avisará cuando haya algo que decirte.` : `${nombreEco()} no te avisará. Puedes volver a encenderlo con la campana de su pantalla.`);
  } catch (e) {
    toast('error', e instanceof Error ? e.message : 'No se pudo guardar. Vuelve a intentarlo.');
  }
}

export function Campana() {
  const { datos } = useConsulta(api.CLAVE_NOVEDADES, api.novedades);
  const si = datos?.encendidos ?? true;
  return <BotonIcono icono={si ? 'bell' : 'bell-off'} etiqueta={`Avisos de ${useNombreEco()}`} aria-pressed={si} disabled={!datos} className={cn('pointer-coarse:size-12', si && 'border-menta text-menta')} onClick={() => void encender(!si)} />;
}
