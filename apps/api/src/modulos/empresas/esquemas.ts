import { z } from 'zod';
import { DATOS_INVALIDOS, idOpcional, marcada, texto } from '@/lib/esquema';

/** N3-03 · Plantillas de correo a empresas. Lo obligatorio y sus mensajes los da el servicio. */
export const plantillaCorreoSchema = z.object({
  id: idOpcional, nombre: texto(500), asunto: texto(1000), cuerpo: texto(20_000),
  adjuntar_reporte: marcada, adjuntar_evaluaciones: marcada, es_predeterminada: marcada, activo: z.boolean({ error: DATOS_INVALIDOS }).nullish().transform((v) => v !== false),
});
export const elegirPlantillaSchema = z.object({ id: idOpcional });
export const probarPlantillaSchema = z.object({ para: texto(320), asunto: texto(1000), cuerpo: texto(20_000) });
