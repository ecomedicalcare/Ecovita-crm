import { z } from 'zod';
import { idOpcional, marcada, texto } from '../../lib/esquema';

/** N3-03 · El ticket de acceso de una visita. */
export const ticketSchema = z.object({ origen: texto(40), id: idOpcional, auto: marcada, reimprimir: marcada });
