import { delicadoDeWeb, type DosPasosSesion } from '@ecovita/shared';

/** Cómo está la sesión para los módulos delicados: lo usa la precarga para no pedir datos que la API no va a dar. */
let actual: DosPasosSesion | undefined;
export const dosPasos = {
  poner(d: DosPasosSesion | undefined) { actual = d; },
  /** ¿Esa pantalla está detrás de la puerta (falta el código o activar los dos pasos)? */
  cierra: (ruta: string) => (actual?.estado === 'codigo' || actual?.estado === 'activar') && !!delicadoDeWeb(ruta),
};
