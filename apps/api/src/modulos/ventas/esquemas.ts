import { z } from 'zod';
import { idOpcional, numero, siNo, texto } from '../../lib/esquema';

/**
 * N3-03 · Lo que acepta cada acción de /api/ventas. Los límites de cada campo, las reglas fiscales y sus mensajes los da el
 * servicio. En una venta sin conexión (`pos_subir`) se piden los mismos tipos que la pantalla ya guardó en el equipo.
 */
export const TOPE_ENVIO = 15 * 1024 * 1024; // el PDF adjunto, en base64
const cliente = z.object({ tipo: texto(40), id: idOpcional, nombre: texto(1000), rnc: texto(100), correo: texto(500), telefono: texto(200) }).nullish();
const lineas = z.array(z.object({ item_id: idOpcional, descripcion: texto(5000), cantidad: numero, precio: numero, descuento_pct: numero, impuesto_id: idOpcional,
  impuesto_tasa: numero, medico_id: idOpcional })).max(500, 'La venta trae demasiadas líneas.').nullish();
const pagos = z.array(z.object({ metodo: texto(40), monto: numero, referencia: texto(500) })).max(50).nullish();
const soloId = z.object({ id: idOpcional });
const conMotivo = z.object({ id: idOpcional, motivo: texto(2000) });
const ventaPos = { cliente, condicion: texto(20), notas: texto(5000), medico_id: idOpcional, cita_id: idOpcional, lineas, pagos };

export const esquemasVentas = {
  guardar: z.object({ id: idOpcional, uuid: texto(60), tipo: texto(20), cliente, fecha: texto(40), vence: texto(40), ncf_tipo_id: idOpcional, moneda: texto(10), notas: texto(5000),
    paciente_atendido_id: idOpcional, vendedor_id: idOpcional, sucursal_id: idOpcional, lineas }),
  emitir: soloId, convertir: soloId, ecf_enviar: soloId,
  cobrar: z.object({ id: idOpcional, monto: numero, metodo: texto(40), referencia: texto(500) }),
  anular_cobro: z.object({ cobro_id: idOpcional, motivo: texto(2000) }),
  nota_credito: z.object({ factura_id: idOpcional, motivo: texto(2000), metodo: texto(40),
    lineas: z.array(z.object({ linea_id: idOpcional, cantidad: numero, monto: numero, devolver_inventario: siNo })).max(500).nullish() }),
  ecf_reemitir: z.object({ id: idOpcional, rnc: texto(100), nombre: texto(1000) }),
  anular: z.object({ id: idOpcional, motivo: texto(2000), nota: texto(2000), con_cobros: siNo }),
  enviar: z.object({ id: idOpcional, canal: texto(20), destino: texto(500), pdf: texto(TOPE_ENVIO) }),
  caja_abrir: z.object({ fondo: numero, notas: texto(5000), caja_chica_id: idOpcional }),
  caja_cerrar: z.object({ id: idOpcional, contado: numero, conteo: z.record(z.string().max(10), numero).nullish(), notas: texto(5000), recibe_usuario: texto(200), recibe_clave: texto(500) }),
  caja_reabrir: conMotivo,
  caja_aprobar: z.object({ id: idOpcional, accion: texto(20), motivo: texto(2000) }),
  pos_vender: z.object({ uuid: texto(60), fecha: texto(40), ncf_tipo_id: idOpcional, vendedor_id: idOpcional, sucursal_id: idOpcional, ...ventaPos }),
  pos_equipo_registrar: z.object({ nombre: texto(500) }),
  pos_equipo_revocar: soloId,
  pos_bloques: z.object({ token: texto(500), usados: z.array(z.object({ id: idOpcional, usado_hasta: numero })).max(500).nullish() }),
  pos_subir: z.object({ token: texto(500), venta: z.object({ uuid: texto(60), numero: texto(60), ncf: texto(60), creado: texto(60), total: numero,
    cajero: z.object({ id: idOpcional }).nullish(), venta: z.object(ventaPos).nullish() }).nullish() }),
  pos_pulso: z.object({ token: texto(500), pendientes: numero }),
};
