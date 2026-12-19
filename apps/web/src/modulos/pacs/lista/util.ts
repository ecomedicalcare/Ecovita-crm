import { ESTADO_PACS, ESTADOS_PACS } from '@ecovita/shared';

/** Pestañas por estado: Todos (con el acento de la paleta) + un estado cada una, con el color de su estado. */
export const PESTANAS: { valor: string; etiqueta: string; icono: string; color?: string }[] = [
  { valor: 'todos', etiqueta: 'Todos', icono: 'layers' },
  ...ESTADOS_PACS.map((e) => ({ valor: e, etiqueta: ESTADO_PACS[e].l, icono: ESTADO_PACS[e].ico, color: ESTADO_PACS[e].color })),
];
