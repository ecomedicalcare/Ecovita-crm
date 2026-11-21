import { ESTADO_PACS, ESTADOS_PACS } from '@ecovita/shared';

/** Pestañas por estado (pacs.php): Todos + un estado cada una, con el color de su estado. */
export const PESTANAS = [
  { valor: 'todos', etiqueta: 'Todos', icono: 'layers', color: '#0891b2' },
  ...ESTADOS_PACS.map((e) => ({ valor: e, etiqueta: ESTADO_PACS[e].l, icono: ESTADO_PACS[e].ico, color: ESTADO_PACS[e].color })),
];
