import { contarNuevas, leerNovedades } from '@ecovita/shared';
import md from '../../../../../docs/novedades.md?raw';

/**
 * Las novedades salen de docs/novedades.md, que se empaqueta al compilar: lo que se fusiona a main ya trae su línea y
 * no hace falta tabla ni API. Va en su propio trozo de JS, que el encabezado pide cuando el navegador está libre.
 */
export const NOVEDADES = leerNovedades(md);

/** Lo que la persona no ha visto. Vive aquí (y no en el marco) para que el lector de novedades no pese en la carga inicial. */
export const nuevasDesde = (vistas: string | null) => contarNuevas(NOVEDADES.dias, vistas);
