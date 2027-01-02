import { z } from 'zod';
import { celda, DATOS_INVALIDOS } from '../../lib/esquema';

/**
 * N3-03 · Lo que recibe cada acción de la Agenda. Solo siguen los campos declarados y cada uno es un valor suelto (texto, número o sí/no),
 * nunca un objeto donde se espera un texto. Van como `celda` porque el servicio distingue «no vino» de «vino vacío» y da su propio mensaje.
 */
export const TOPE_AGENDA = 300_000;
const o = z.object;
const id = { id: celda };
const nada = o({});
const pago = { metodo_pago_id: celda, cuenta_destino_tipo: celda, cuenta_destino_id: celda };
const repetir = o({ cada: celda, unidad: celda, veces: celda, hasta: celda }, { error: DATOS_INVALIDOS }).nullish().or(z.literal(['', false]));
const estudio = o({ estudio: celda, item_id: celda, costo: celda, medico_id: celda, cobertura: celda, descuento_tipo: celda, descuento_valor: celda }, { error: DATOS_INVALIDOS });

export const esquemasAgenda = {
  estado: o({ ...id, estado: celda, desde: celda, notificar_noshow: celda, sin_factura: o({ motivo: celda, urgente: celda }, { error: DATOS_INVALIDOS }).nullish() }),
  flujo: o({ ...id, paso: celda, quita: celda, volver: celda }),
  llamar: o(id),
  guardar: o({
    ...id, uuid: celda, nombre: celda, apellido: celda, telefono: celda, email: celda, cedula_pasaporte: celda, fecha: celda, hora: celda, estudios: z.array(estudio, { error: DATOS_INVALIDOS }).max(50, DATOS_INVALIDOS).nullish(),
    descuento_tipo: celda, descuento_valor: celda, descuento_motivo: celda, fecha_nacimiento: celda, sexo: celda, nacionalidad: celda, direccion: celda, notas: celda, medico_id: celda, paciente_id: celda,
    forzar: celda, repetir, duracion_manual: celda, urgente: celda, ars_id: celda, ars_afiliado: celda, ars_autorizacion: celda, ars_plan: celda, confirmar: celda, canal: celda, lista_espera: celda,
    enviar_email: celda, enviar_whatsapp: celda, avisar_cambio: celda,
  }),
  mover: o({ ...id, fecha: celda, medico_id: celda, duracion: celda, solo_hora: celda, forzar: celda, avisar: celda }),
  serie_previa: o({ repetir, fecha: celda, hora: celda, duracion: celda, medico_id: celda, recursos: celda }),
  serie_accion: o({ ...id, accion: celda, fecha: celda, hora: celda }),
  eliminar: o({ ...id, motivo: celda }),
  restaurar: o(id),
  espera_guardar: o({ ...id, nombre: celda, telefono: celda, email: celda, estudio: celda, notas: celda, preferencia: celda, medico_id: celda, paciente_id: celda }),
  espera_estado: o({ ...id, estado: celda }),
  cobrar: o({ ...id, ...pago, completar: celda, facturar: celda, vendedor_id: celda, sucursal_id: celda, usar_paciente_id: celda, no_es_duplicado: celda }),
  anular_cobro: o({ ...id, motivo: celda }),
  corregir_cobro: o({ ...id, ...pago, motivo: celda, fecha: celda, hora: celda }),
  completar_facturas: nada,
  cierre_impreso: o({ p: celda, desde: celda, hasta: celda, n: celda, todos: celda, filtros: celda }),
  recordatorio: o({ ...id, canal: celda }),
  sms_manual: o({ ...id, tipo: celda }),
  avisos_guardar: o({ automaticos: celda, recordatorios: celda,
    esquema: z.array(o({ clave: celda, horas_antes: celda, etiqueta: celda, canal: celda, activo: celda }, { error: DATOS_INVALIDOS }), { error: DATOS_INVALIDOS }).max(50, DATOS_INVALIDOS).nullish() }),
  cierre_auto: o({ activo: celda, hora: celda, montos: celda }),
  tv_enlace: nada, llamar_prueba: nada, resumen_diario_prueba: nada,
  resumen_meta: o({ meta: celda }),
  resumen_pdf: o({ desde: celda, hasta: celda, medico: celda }),
};
