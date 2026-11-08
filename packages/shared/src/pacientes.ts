import { z } from 'zod';

export interface PacienteResumen {
  id: number;
  codigo: string | null;
  nombre: string;
  apellido: string;
  cedula: string | null;
  telefono: string | null;
  email: string | null;
  fechaNacimiento: string | null;
  sexo: string | null;
}

export const listaPacientesQuery = z.object({
  q: z.string().trim().max(100).optional(),
  pagina: z.coerce.number().int().min(1).default(1),
  porPagina: z.coerce.number().int().min(1).max(100).default(25),
});
export type ListaPacientesQuery = z.infer<typeof listaPacientesQuery>;
