/**
 * Quita solo etiquetas HTML de verdad («<b>», «</p>», «<img …>»). Lo que el médico escribe con «<» y «>» se queda: antes
 * «PA <140/90 y Hb >12» se guardaba como «PA 12» (25-dic-2026).
 */
export const quitarEtiquetas = (t: string, por = '') => t.replace(/<(?:\/?[a-z][^<>]*|!--[\s\S]*?--)>/gi, por);
