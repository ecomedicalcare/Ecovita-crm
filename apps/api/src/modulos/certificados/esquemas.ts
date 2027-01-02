import { z } from 'zod';
import { celda, DATOS_INVALIDOS } from '../../lib/esquema';

/**
 * N3-03 · Lo que recibe cada acción de Certificados. Cada campo es un valor suelto y el servicio da su propio mensaje;
 * los textos de un idioma son grupos de «clave → texto» (el servicio limpia y recorta cada uno).
 */
const MB = 1024 * 1024;
/** El PDF viaja en el envío por correo; lo demás es texto. */
export const topeCertificados = (accion: string) => (accion === 'enviar' ? 15 : 2) * MB;
const o = z.object;
const cert = { cert_id: celda };
const grupo = z.record(z.string(), z.unknown(), { error: DATOS_INVALIDOS }).nullish();
const textos = { etiquetas: grupo, frases: grupo, nacionalidad: grupo, especialidad: grupo };
const ids = z.array(celda, { error: DATOS_INVALIDOS }).max(1000, DATOS_INVALIDOS).or(celda);
const idioma = { codigo: celda, nombre: celda, nombre_es: celda, bandera: celda };
const documento = {
  idioma_certificado: celda, diagnostico: celda, observaciones: celda, apto: celda, medico_ref_id: celda, texto_personalizado: celda, reposo_dias: celda, fecha_inicio: celda, fecha_fin: celda, dias_vigencia: celda,
  sv_ta_sistolica: celda, sv_ta_diastolica: celda, sv_fc: celda, sv_resp: celda, sv_peso: celda, sv_talla: celda, sv_peso_unidad: celda, sv_incluir_en_pdf: celda, destino_pais: celda, apostillar: celda, dirigido_a: celda, hora_llegada: celda, hora_salida: celda,
};

export const esquemasCertificados = {
  crear: o({ ...documento, paciente_id: celda, tipo_certificado: celda, consulta_id: celda, evaluacion_id: celda, empresa_id: celda, medico_cofirmante_id: celda, justificacion_no_apto: celda, renovado_de_id: celda, orden_id: celda }),
  editar: o({ ...documento, ...cert }),
  emitir: o(cert),
  anular: o({ ...cert, motivo: celda }),
  papelera: o({ ...cert, ids, motivo: celda }),
  restaurar: o({ ids }),
  idioma: o({ ...cert, idioma_certificado: celda, texto_personalizado: celda }),
  enviar: o({ ...cert, canal: celda, destino: celda, lote: celda, pdf: z.string({ error: DATOS_INVALIDOS }).nullish() }),
  plantilla: o({ tipo: celda, idioma: celda, contenido_base: celda }),
  traducir: o({ texto: celda, idioma_origen: celda, idioma_destino: celda }),
  firma_sello: o({ ...cert, firma: celda, sello: celda, restablecer: celda }),
  idioma_crear: o({ ...idioma, traducir: celda, base: o({ ...textos, plantillas: grupo }, { error: DATOS_INVALIDOS }).nullish() }),
  idioma_guardar: o({ ...idioma, textos: o(textos, { error: DATOS_INVALIDOS }).nullish() }),
  idioma_borrar: o({ codigo: celda }),
  correo_plantilla: o({ asunto: celda, cuerpo: celda, ap_asunto: celda, ap_cuerpo: celda }),
  quitar_apostilla: o(cert),
  enviar_apostilla: o({ ...cert, destino: celda }),
  diseno: o({ activo: celda }),
  zip_log: o({ n: celda }),
};
