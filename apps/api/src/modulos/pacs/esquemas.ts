import { z } from 'zod';
import { DATOS_INVALIDOS, celda, idOpcional, siNo, siViene, texto } from '../../lib/esquema';

/**
 * N3-03 · Lo que acepta cada acción de POST /api/pacs (subir y collage llegan como formulario y los revisa su servicio). Lo
 * obligatorio, sus mensajes, el saneado del informe y el largo de cada dato los da el servicio.
 */
export const TOPE_ENVIO_PACS = 60 * 1024 * 1024; // un PDF en base64 por estudio; envios/enviar.ts revisa su formato y su peso
const corto = texto(1000), largo = texto(50_000), html = texto(1_000_000);
const ids = (max: number) => z.array(idOpcional, { error: DATOS_INVALIDOS }).max(max).nullish();
const nada = z.object({});
const soloId = z.object({ id: idOpcional }), estudio = z.object({ estudio_id: idOpcional }), plantilla = z.object({ plantilla_id: idOpcional });
/** Su servicio ya lo valida con el esquema compartido, que dice qué campo está mal (`adendaSchema`, `avisoCriticoSchema`…). */
const enSuServicio = z.looseObject({});
/** Lo escrito en el informe, por sección, para la IA. */
const contexto = z.record(z.string().max(100, DATOS_INVALIDOS), html, { error: DATOS_INVALIDOS }).refine((v) => Object.keys(v).length <= 50, DATOS_INVALIDOS).nullish();
const chat = z.object({ estudio_id: idOpcional, conversacion: idOpcional, desde: idOpcional, hasta: idOpcional, pedido: corto, mensaje: texto(100_000), contexto });

export const esquemasPacs = {
  crear: z.object({ paciente_id: idOpcional, modalidad: corto, tipo_estudio: corto, region_anatomica: corto, medico_solicitante_texto: corto, medico_interpreta_id: idOpcional, equipo_utilizado: corto,
    lado: corto, indicacion_clinica: largo, prioridad: corto, urgente: celda, notas_tecnico: largo, imagenes_vigencia_dias: celda }),
  estado: z.object({ estudio_id: idOpcional, estado: corto, destino: corto, motivo: largo }),
  cancelar: z.object({ estudio_id: idOpcional, motivo: largo }),
  reabrir: estudio,
  eliminar: z.object({ estudio_id: idOpcional, ids: ids(5000), motivo: largo }),
  referencia: z.object({ estudio_id: idOpcional, medico_solicitante_texto: corto, indicacion_clinica: largo }),
  lado: z.object({ estudio_id: idOpcional, lado: corto }),
  eliminar_imagen: z.object({ archivo_id: idOpcional }),
  visor_sesion: estudio,
  // La referencia solo cambia si la pantalla la manda
  guardar_informe: z.object({ estudio_id: idOpcional, medico_firmante_id: idOpcional, plantilla_id: idOpcional, finalizar: celda, tecnica: html, hallazgos: html, conclusion: html, recomendaciones: html,
    critico: siNo, critico_texto: largo, lado_confirmado: siNo, mapa_confirmado: siNo, base: corto, motivo_cambio: largo, medico_solicitante_texto: siViene(corto), indicacion_clinica: siViene(largo) }),
  reabrir_informe: estudio,
  critico_avisar: enSuServicio, critico_correo: enSuServicio, adenda: enSuServicio, guardar_frase: enSuServicio,
  mapa_crear: z.object({ estudio_id: idOpcional, region: corto, sistemas: z.array(corto, { error: DATOS_INVALIDOS }).max(20).nullish(), sin_orden: siNo, fistula: siNo }),
  mapa_guardar: z.object({ estudio_id: idOpcional, datos: z.unknown() /* datosMapaZ, en su servicio */, base: corto, registrar: siNo }),
  mapa_version: z.object({ estudio_id: idOpcional, motivo: largo }),
  // Sin `pareja_id`, la plantilla conserva la suya
  guardar_plantilla: z.object({ plantilla_id: idOpcional, nombre: corto, modalidad: corto, tipo_estudio: corto, clasificacion: corto, activa: celda, pareja_id: siViene(idOpcional), tecnica_base: html,
    hallazgos_base: html, conclusion_base: html, recomendaciones_base: html }),
  pdf_log: z.object({ estudio_id: idOpcional, modo: corto }),
  activar_plantilla: z.object({ plantilla_id: idOpcional, activa: celda }),
  papelera_plantilla: plantilla,
  reordenar_plantillas: z.object({ modalidad: corto, ids: ids(5000) }),
  guardar_categoria: z.object({ id: idOpcional, nombre: corto, color: corto, modalidad: corto }),
  eliminar_categoria: soloId,
  restaurar_plantilla: z.object({ plantilla_id: idOpcional, version_id: idOpcional }),
  borrar_frase: z.object({ frase_id: idOpcional }),
  clasificar_estudio: z.object({ modalidad: corto, tipo_estudio: corto, categoria_id: idOpcional }),
  // `archivos` ausente: todas las del modo; vacía: ninguna
  enviar: z.object({ estudios: ids(200), canal: corto, email: corto, telefono: corto, asunto: corto, cuerpo: largo, modo: corto, collages: siNo, por_enlace: siNo, zip: siNo, archivos: ids(5000),
    adjuntos: z.array(z.object({ nombre: corto, b64: texto(TOPE_ENVIO_PACS) }), { error: DATOS_INVALIDOS }).max(50).nullish() }),
  whatsapp_enviado: z.object({ estudios: ids(200), telefono: corto }),
  purga_ejecutar: nada, purga_auto: nada, probar_recordatorio: nada, ia_medir: nada, ia_verificar: nada,
  puente_crear: z.object({ nombre: corto, meses: celda }),
  puente_revocar: soloId,
  equipo_guardar: z.object({ id: idOpcional, nombre: corto, ae_title: corto, modalidad: corto, ip: corto, con_lista: siNo, activo: siNo }),
  equipo_borrar: soloId,
  sin_asignar_asignar: z.object({ clave: corto, estudio_id: idOpcional }),
  sin_asignar_descartar: z.object({ clave: corto, motivo: largo }),
  confirmar_paciente: estudio,
  puente_codigo: z.object({ nombre: corto }),
  ia_sugerir: z.object({ estudio_id: idOpcional, modo: corto, pedido: texto(100_000), contexto }),
  ia_chat: chat, ia_chat_vivo: chat,
  ia_revisar: z.object({ estudio_id: idOpcional, contexto }),
  ia_aprender: z.object({ estudio_id: idOpcional, contexto }),
  ia_memoria_guardar: z.object({ id: idOpcional, ambito: corto, tipo: corto, texto: texto(50_000), origen: corto }),
  ia_memoria_borrar: soloId,
  ia_limpiar: z.object({ estudio_id: idOpcional, conversacion: idOpcional }),
  ia_parar: z.object({ pedido: corto }),
  ia_pedido: z.object({ estudio_id: idOpcional, pedido: corto }),
  ia_valorar: z.object({ id: idOpcional, util: siNo, preferencia: corto }),
  zip_log: z.object({ n: idOpcional }),
};
