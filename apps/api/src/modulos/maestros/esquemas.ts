import { z } from 'zod';
import { idOpcional, numero, siNo, texto } from '../../lib/esquema';

/** N3-03 · Lo que acepta cada acción de /api/contactos. Lo obligatorio, el RNC y los topes de crédito los revisa el servicio. */
export const esquemasContactos = {
  guardar: z.object({ id: idOpcional, tipo: texto(20), persona: texto(20), nombre: texto(1000), nombre_comercial: texto(1000), rnc: texto(100), telefono: texto(200), correo: texto(500),
    direccion: texto(2000), persona_contacto: texto(500), dias_credito: numero, limite_credito: numero, tipo_ncf: texto(20), moneda: texto(10), notas: texto(5000), activo: siNo, forzar: siNo }),
  accion: z.object({ id: idOpcional, accion: texto(20) }),
  importar_empresas: z.object({}),
  credito: z.object({ id: idOpcional, aprobado: siNo, limite: numero, motivo: texto(2000) }),
};
