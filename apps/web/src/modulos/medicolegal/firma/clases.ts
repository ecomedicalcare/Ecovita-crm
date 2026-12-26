/**
 * Médico-legales · ver y firmar (Parte B, 26-dic-2026). El papel, el modo paciente y el sello son documento y animación
 * armados en parte desde JS (sello.ts), así que se estilizan por dentro con utilidades de estilos/tokens-medicolegal-*.css.
 * Cada grupo va completo en su raíz: las partes 2, 3… siguen a la primera.
 */
export const PAPEL = 'papel-dl papel-dl-2 papel-dl-3';
export const KIOSCO = 'kiosco-dl kiosco-dl-2 kiosco-dl-3 kiosco-dl-4';
export const SELLO = 'sello-dl sello-dl-2 sello-dl-3';
/** Formatos de Quill (títulos numerados, alineación, sangrías, fuentes, tablas) en el documento terminado. */
export const CUERPO = 'cuerpo-dl';

/** Tarjeta del panel lateral y su título con el ícono en el acento. */
export const TARJETA = 'ck-card flex flex-none flex-col gap-4 p-4';
export const TITULO = 'flex items-center gap-2 text-base font-extrabold [&>svg]:size-4 [&>svg]:text-primary';
/** Rótulo de un campo del panel con su «(opcional)» suave. */
export const ROT = 'text-xs font-bold [&>small]:font-medium [&>small]:text-muted-foreground';
