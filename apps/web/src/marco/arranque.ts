import { matchPath } from 'react-router-dom';
import { dosPasos } from '@/lib/dosPasos';
import { refrescoInicial, tokens } from '@/lib/api';
import { traerPantalla } from '@/modulos/cargarPantalla';
import { MODULOS } from '@/modulos/registro';
import { adelantarPreferencias } from './encabezado/usePreferencias';
import { precargarMarco } from './useDatosMarco';

/** El módulo registrado al que lleva una ruta (con sus parámetros, como /pacientes/:id). */
export const moduloDe = (pathname: string) => MODULOS.find((m) => matchPath(m.ruta, pathname));

/**
 * Arranque en paralelo (docs/plan-rendimiento.md, fase 1). Antes todo iba en fila: código → sesión → pantalla →
 * preferencias y marco → datos. Ahora, apenas carga el código:
 * - la pantalla de la ruta abierta empieza a descargarse mientras se recupera la sesión;
 * - en cuanto hay sesión se piden juntos el marco, las preferencias y los datos que el módulo declara en registro.ts.
 */
export function adelantarArranque() {
  const m = moduloDe(location.pathname);
  if (m) traerPantalla(m.Pagina);
  m?.datos?.prep?.(); // REN-308: el código del api del módulo baja junto con la pantalla, no después de la sesión
  void refrescoInicial(); // la sesión, sin esperar a que React monte la app
  tokens.alEntrar(() => {
    precargarMarco();
    adelantarPreferencias();
    if (!dosPasos.cierra(location.pathname)) m?.datos?.();
  });
}
