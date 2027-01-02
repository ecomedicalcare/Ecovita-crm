import { describe, expect, it } from 'vitest';
import { ticketSchema } from '../src/modulos/visitas/esquemas';

/** La Agenda pide el ticket sin decir «reimprimir»: una casilla que no viene es «no», no un cuerpo inválido. */
describe('marcada: casilla que puede faltar', () => {
  it('sin venir queda en no; solo true la marca', () => {
    expect(ticketSchema.parse({ origen: 'cita', id: 7 })).toEqual({ origen: 'cita', id: 7, auto: false, reimprimir: false });
    expect(ticketSchema.parse({ origen: 'cita', id: 7, auto: true, reimprimir: 'si' })).toMatchObject({ auto: true, reimprimir: false });
  });
});
