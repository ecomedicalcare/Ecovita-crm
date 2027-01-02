import { z } from 'zod';
import { DATOS_INVALIDOS, idOpcional, numero, siNo, texto } from '../../lib/esquema';

/** N3-03 · Lo que acepta cada acción de /api/tesoreria. Lo obligatorio y sus mensajes los da el servicio. */
const tipo = texto(20), fecha = texto(40), accion = texto(40);
const sobreUno = z.object({ id: idOpcional, accion });
/** El extracto del banco, pegado o leído del archivo: más largo se rechaza, para no conciliar solo una parte. */
const extracto = { texto: z.string({ error: DATOS_INVALIDOS }).max(2_000_000, 'El extracto es demasiado grande. Impórtalo por meses.').nullish().transform((v) => v ?? ''), mapa: z.record(z.string(), z.number(), { error: DATOS_INVALIDOS }).nullish() };

export const TOPE_EXTRACTO = 8 * 1024 * 1024;
export const esquemasTesoreria = {
  guardar: z.object({ tipo, id: idOpcional, cuenta_contable_id: idOpcional, nombre: texto(500), numero: texto(200), tipo_cuenta: texto(40), moneda: texto(40), fondo: numero }),
  accion: z.object({ tipo, id: idOpcional, accion }),
  mov: z.object({ tipo, id: idOpcional, mov: texto(40), monto: numero, contrapartida_id: idOpcional, fecha, descripcion: texto(2000), referencia: texto(500), concepto_id: idOpcional }),
  contabilizar: z.object({ tipo, mov_id: idOpcional, contrapartida_id: idOpcional }),
  transferir: z.object({ origen_tipo: tipo, origen_id: idOpcional, destino_tipo: tipo, destino_id: idOpcional, monto: numero, fecha, descripcion: texto(2000) }),
  gasto: z.object({
    id: idOpcional, fecha, vence: fecha, ncf: texto(60), rnc: texto(60), monto: numero, itbis: numero, estado: texto(20), pago_origen: texto(40), confirmar_duplicado: siNo, proveedor: texto(500),
    concepto_id: idOpcional, centro_costo_id: idOpcional, cuenta_id: idOpcional, tipo_pago_id: idOpcional, descripcion: texto(5000),
  }),
  gasto_accion: sobreUno,
  extracto_previa: z.object(extracto),
  conciliar: z.object({ ...extracto, banco_id: idOpcional, hasta: fecha, saldo_extracto: numero, archivo: texto(500), notas: texto(5000) }),
  conciliacion_accion: sobreUno,
  conciliacion_linea: z.object({ linea_id: idOpcional, accion, movimiento_id: idOpcional, mov: texto(40), descripcion: texto(2000), contrapartida_id: idOpcional }),
  conciliacion_auto: z.object({ id: idOpcional }),
  tasa: z.object({ fecha, moneda: texto(20), compra: numero, venta: numero, fuente: texto(20), notas: texto(2000) }),
  tasa_borrar: z.object({ id: idOpcional }),
};
