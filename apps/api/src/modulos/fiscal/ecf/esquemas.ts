import { z } from 'zod';
import { texto } from '../../../lib/esquema';

/** N3-03 · Lo que acepta cada acción de /api/ecf (el certificado va aparte, como archivo). */
export const esquemasEcf = {
  clave_api: z.object({ clave: texto(2000) }),
  quitar: z.object({ que: texto(20) }),
  verificar: z.object({}), activar: z.object({}), desactivar: z.object({}),
  cert_paso: z.object({ paso: texto(60), estado: texto(20), nota: texto(5000), referencia: texto(500), fecha: texto(40) }),
  cert_ambiente: z.object({ ambiente: texto(40) }),
};
