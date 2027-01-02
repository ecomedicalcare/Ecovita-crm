import { z } from 'zod';
import { idOpcional, numero, siNo, texto } from '../../lib/esquema';

/** N3-03 · Lo que acepta cada acción de /api/compras. Lo obligatorio, las reglas fiscales y sus mensajes los da el servicio. */
export const esquemasCompras = {
  guardar: z.object({
    id: idOpcional, fecha: texto(40), vence: texto(40), ncf: texto(60), ncf_modificado: texto(60), rnc: texto(60), proveedor: texto(500), proveedor_id: idOpcional,
    servicios: numero, bienes: numero, itbis: numero, ret_itbis_pct: numero, ret_isr_pct: numero, isc: numero, otros: numero, propina: numero,
    isr_tipo: texto(20), tipo_bienes: texto(20), itbis_costo: siNo, confirmar_duplicado: siNo, concepto_id: idOpcional, cuenta_id: idOpcional, centro_costo_id: idOpcional, notas: texto(5000),
  }),
  anular: z.object({ id: idOpcional, motivo: texto(2000) }),
  pagar: z.object({ id: idOpcional, monto: numero, fecha: texto(40), origen: texto(40), forma: texto(10), referencia: texto(500) }),
  anular_pago: z.object({ pago_id: idOpcional, motivo: texto(2000) }),
};
