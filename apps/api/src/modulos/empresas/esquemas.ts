import { z } from 'zod';
import { DATOS_INVALIDOS, idOpcional, marcada, texto } from '@/lib/esquema';

/** N3-03 · Papelera de empresas y plantillas de correo a empresas. Lo obligatorio y sus mensajes los da el servicio. */
export const restaurarEmpSchema = z.object({
  ids: z.array(z.coerce.number({ error: DATOS_INVALIDOS }).int(DATOS_INVALIDOS).positive(DATOS_INVALIDOS), { error: 'No se eligió ninguna empresa.' }).max(200, 'Se restauran hasta 200 empresas a la vez.'),
});
export const plantillaCorreoSchema = z.object({
  id: idOpcional, nombre: texto(500), asunto: texto(1000), cuerpo: texto(20_000),
  adjuntar_reporte: marcada, adjuntar_evaluaciones: marcada, es_predeterminada: marcada, activo: z.boolean({ error: DATOS_INVALIDOS }).nullish().transform((v) => v !== false),
});
export const elegirPlantillaSchema = z.object({ id: idOpcional });
export const probarPlantillaSchema = z.object({ para: texto(320), asunto: texto(1000), cuerpo: texto(20_000) });
