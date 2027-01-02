import { z } from 'zod';
import { idOpcional, numero, numeroSiViene, siNo, texto } from '../../lib/esquema';

/** N3-03 · Lo que acepta cada acción de /api/seguros. Lo obligatorio y las reglas de cada lote las da el servicio. */
export const TOPE_LOTE = 15 * 1024 * 1024; // el PDF del lote, en base64
export const esquemasSeguros = {
  guardar: z.object({ id: idOpcional, nombre: texto(500), rnc: texto(100), publica: siNo, telefono: texto(200), correo: texto(500), glosa_asume: texto(20), notas: texto(5000), activa: siNo }),
  eliminar: z.object({ id: idOpcional, motivo: texto(2000) }),
  tarifas: z.object({ ars_id: idOpcional, plan: texto(300), tarifas: z.array(z.object({ item_id: idOpcional, tipo: texto(20), valor: numero, requiere_autorizacion: siNo }))
    .max(2000, 'El tarifario trae demasiadas filas.').nullish() }),
  lote: z.object({ ars_id: idOpcional, desde: texto(40), hasta: texto(40) }),
  lote_envio: z.object({ lote_id: idOpcional, destino: texto(500), pdf: texto(TOPE_LOTE) }),
  lote_pago: z.object({ lote_id: idOpcional, metodo: texto(40), referencia: texto(500), monto: numeroSiViene,
    glosas: z.array(z.object({ reclamo_id: idOpcional, monto: numero, motivo: texto(2000) })).max(5000).nullish() }),
};
