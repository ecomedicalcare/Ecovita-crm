import type { PermisoPedido } from '@ecovita/shared';
import type { Peticion } from '../acceso/registro';
import { exigir, id, log, puede, s, type Entrada, type Quien } from './comun';
import { opciones, pacientes } from './catalogos';
import { lista } from './lista/lista';
import { pulso } from './lista/pulso';
import { saludPuente } from './puente/salud';
import { estadisticas } from './lista/estadisticas';
import { historia } from './lista/historia';
import { actividad, estudio, previos } from './estudio/leer';
import { crearEstudio } from './estudio/crear';
import { cambiarEstado, cancelar, eliminar, reabrir } from './estudio/estados';
import { guardarReferencia } from './estudio/referencia';
import { eliminarImagen } from './imagenes/subir';
import { recetaCollage } from './imagenes/collage';
import { datosInforme } from './informe/leer';
import { guardarInforme, reabrirInforme } from './informe/guardar';
import { guardarPlantilla } from './plantillas/guardar';
import { centroPacs, pdfCtxPacs, pdfLogPacs } from './informe/pdf';
import { activarPlantilla, listaPlantillas, papeleraPlantilla, reordenarPlantillas } from './plantillas/lista';
import { restaurarPlantilla, versionesPlantilla } from './plantillas/versiones';
import { borrarFrase, guardarFrase, listaFrases } from './plantillas/frases';
import { clasificarEstudio, eliminarCategoria, guardarCategoria } from './plantillas/categorias';
import { datosEnvio, loteEnvio } from './envios/datos';
import { enviarPaciente } from './envios/enviar';
import { whatsappEnviado } from './envios/whatsapp';
import { auto, ejecutar, vistaPrevia } from './retencion/purga';
import { recordatorioPacs } from './retencion/recordatorio';
import { estadoIa, sugerir, verificar } from './ia/asistente';
import { chat, estadoPedido, historial, limpiar, parar, valorar } from './ia/chat';
import { revisar } from './ia/revisar';
import { crearSesionVisor } from './visor-nube/sesion';
import { aprender, borrarMemoria, guardarMemoria, listaMemoria } from './ia/memoria';
import { listaBiblioteca } from './ia/biblioteca';
import { medir, mediciones } from './ia/medir';
import { crearMapa, guardarMapa, obtenerMapa, versionMapa } from './mapa/mapa';
import { firmaMedico } from '../evaluaciones/form';
import { guardarLado } from './estudio/candado';
import { registrarVista } from './estudio/visto';
import { crearPuente, listarPuentes, revocarPuente } from './puente/clave';
import { borrarEquipo, guardarEquipo, listarEquipos } from './puente/equipos';
import { confirmarPaciente } from './puente/confirmar';
import { crearCodigo } from './puente/codigo';
import { asignarSinAsignar, descartarSinAsignar, estudiosParaAsignar, listarSinAsignar } from './puente/bandeja';
import { avisarCritico, contactoCritico, correoCritico } from './informe/critico';
import { guardarAdenda } from './informe/adenda';

/**
 * Registro de acciones de PACS (pacs-actions.php → /api/pacs/:accion). Cada sección agrega aquí las suyas con el
 * permiso que pide; la ruta solo despacha. Permiso de entrada: puede_ver_pacs; cada acción que cambia algo vuelve a
 * revisar el suyo dentro de su función (crear, editar, informar, eliminar).
 */
export type Consulta = URLSearchParams;
export interface Ctx { q: Quien; p: Peticion; origen: string }
export type AccionGet = (s: Consulta, c: Ctx) => Promise<unknown>;
export type AccionPost = (i: Entrada, c: Ctx) => Promise<unknown>;
export const PERMISO_ENTRADA: PermisoPedido = 'puede_ver_pacs';

/** Filtros de la lista que viajan por la URL. */
export const FILTROS = ['q', 'tab', 'estado', 'modalidad', 'medico', 'urgente', 'critico', 'desde', 'hasta', 'vigencia', 'vista', 'page', 'ids'] as const;
export const filtrosDe = (sp: Consulta) => Object.fromEntries(FILTROS.map((k) => [k, sp.get(k)]));

export const GET: Record<string, AccionGet> = {
  opciones: (_, { q }) => opciones(q),
  lista: (sp) => lista(filtrosDe(sp)),
  pulso: (sp) => pulso(filtrosDe(sp)),
  estadisticas: () => estadisticas(),
  historia: (sp) => historia(sp.get('paciente_id'), sp.get('estudio_id')),
  estudio: async (sp, { q, p }) => { const r = await estudio(sp.get('id')); await registrarVista(q, p, r.id, 'ver'); return r; },
  previos: (sp) => previos(sp.get('id')),
  actividad: (sp) => actividad(sp.get('id')),
  pacientes: (sp) => pacientes(s(sp.get('q')), id(sp.get('id'))),
  receta: (sp) => recetaCollage(sp.get('id')),
  // pacs-3 · informe
  informe: (sp) => datosInforme(sp.get('id')),
  mapa: (sp, { q }) => obtenerMapa(q, sp.get('id')),
  critico_contacto: (sp, { q }) => contactoCritico(q, sp.get('id')), // pacs-m2 · F1
  firma: (sp) => firmaMedico(id(sp.get('id'))),
  pdf_ctx: async (sp, { q, p }) => { const r = await pdfCtxPacs(sp.get('id'), sp.get('medico'), q); await registrarVista(q, p, r.estudio.id, 'pdf'); return r; },
  // pacs-3c · plantillas
  plantillas: (_, { q }) => listaPlantillas(q),
  frases: () => listaFrases(),
  plantilla_versiones: (sp, { q }) => versionesPlantilla(q, sp.get('id')),
  centro: async () => ({ centro: await centroPacs() }),
  // pacs-4 · envíos
  envio: (sp, { q }) => datosEnvio(q, sp.get('id')),
  lote_envio: (sp, { q }) => loteEnvio(q, sp.get('ids')),
  // pacs-4b · retención y recordatorios
  purga_previa: (sp, { q }) => vistaPrevia(q, sp),
  puente_listar: (_s, { q }) => listarPuentes(q), // pacs-d1: Configuración › PACS › Puente
  equipos_listar: (_s, { q }) => listarEquipos(q), // pacs-d2: Configuración › PACS › Equipos
  sin_asignar: (_s, { q }) => listarSinAsignar(q), // pacs-d3: Imágenes sin asignar
  sin_asignar_estudios: (sp, { q }) => estudiosParaAsignar(q, sp),
  puente_salud: (_s, { q }) => saludPuente(q), // pacs-d3d: aviso del puente en la lista
  // pacs-4c · asistente de IA
  ia_estado: (_, { q }) => estadoIa(q),
  ia_historial: (sp, { q }) => historial(q, sp.get('id'), sp.get('conversacion')),
  ia_memoria: (_, { q }) => listaMemoria(q),
  ia_biblioteca: (_, { q }) => listaBiblioteca(q),
  ia_mediciones: (_, { q }) => mediciones(q),
};

export const POST: Record<string, AccionPost> = {
  crear: (i, { q, p }) => crearEstudio(q, i, p),
  estado: (i, { q, p }) => cambiarEstado(q, i, p),
  cancelar: (i, { q, p }) => cancelar(q, i, p),
  reabrir: (i, { q, p }) => reabrir(q, i, p),
  eliminar: (i, { q, p }) => eliminar(q, i, p),
  // pacs-2 · visor
  referencia: (i, { q, p }) => guardarReferencia(q, i, p),
  lado: (i, { q, p }) => guardarLado(q, i, p),
  eliminar_imagen: (i, { q, p }) => eliminarImagen(q, i.archivo_id, p),
  // pacs-d6 · visor avanzado en la nube: clave de 30 minutos de un solo estudio
  visor_sesion: (i, { q, p }) => crearSesionVisor(q, i, p),
  // pacs-3 · informe y plantillas
  guardar_informe: (i, { q, p }) => guardarInforme(q, i, p),
  reabrir_informe: (i, { q, p }) => reabrirInforme(q, i, p),
  // pacs-m2 · hallazgo crítico (F1) y adenda (F5)
  critico_avisar: (i, { q, p }) => avisarCritico(q, i, p),
  critico_correo: (i, { q, p }) => correoCritico(q, i, p),
  adenda: (i, { q, p }) => guardarAdenda(q, i, p),
  // map-1 · mapa vascular
  mapa_crear: (i, { q, p }) => crearMapa(q, i, p),
  mapa_guardar: (i, { q, p }) => guardarMapa(q, i, p),
  mapa_version: (i, { q, p }) => versionMapa(q, i, p),
  guardar_plantilla: (i, { q, p }) => guardarPlantilla(q, i, p),
  pdf_log: (i, { q, p }) => pdfLogPacs(q, i, p),
  activar_plantilla: (i, { q, p }) => activarPlantilla(q, i, p),
  papelera_plantilla: (i, { q, p }) => papeleraPlantilla(q, i, p),
  reordenar_plantillas: (i, { q, p }) => reordenarPlantillas(q, i, p),
  guardar_categoria: (i, { q, p }) => guardarCategoria(q, i, p),
  eliminar_categoria: (i, { q, p }) => eliminarCategoria(q, i, p),
  restaurar_plantilla: (i, { q, p }) => restaurarPlantilla(q, i, p),
  guardar_frase: (i, { q, p }) => guardarFrase(q, i, p),
  borrar_frase: (i, { q, p }) => borrarFrase(q, i, p),
  clasificar_estudio: (i, { q, p }) => clasificarEstudio(q, i, p),
  enviar: (i, { q, p, origen }) => enviarPaciente(q, i, p, origen),
  whatsapp_enviado: (i, { q, p }) => whatsappEnviado(q, i, p),
  purga_ejecutar: (_, { q, p }) => ejecutar(q, p),
  puente_crear: (i, { q, p }) => crearPuente(q, i, p),
  puente_revocar: (i, { q, p }) => revocarPuente(q, i, p),
  equipo_guardar: (i, { q, p }) => guardarEquipo(q, i, p),
  equipo_borrar: (i, { q, p }) => borrarEquipo(q, i, p),
  sin_asignar_asignar: (i, { q, p }) => asignarSinAsignar(q, i, p),
  sin_asignar_descartar: (i, { q, p }) => descartarSinAsignar(q, i, p),
  confirmar_paciente: (i, { q, p }) => confirmarPaciente(q, i, p),
  puente_codigo: (i, { q, p }) => crearCodigo(q, i, p),
  purga_auto: (_, { q }) => auto(q),
  probar_recordatorio: async (_, { q }) => { exigir(puede(q, 'puede_cfg_pacs'), 'No tienes permiso.'); return recordatorioPacs(true); },
  ia_sugerir: (i, { q, p }) => sugerir(q, i, p),
  ia_chat: (i, { q, p }) => chat(q, i, p),
  ia_revisar: (i, { q, p }) => revisar(q, i, p),
  ia_aprender: (i, { q, p }) => aprender(q, i, p),
  ia_medir: (_, { q, p }) => medir(q, p),
  ia_memoria_guardar: (i, { q, p }) => guardarMemoria(q, i, p),
  ia_memoria_borrar: (i, { q, p }) => borrarMemoria(q, i, p),
  ia_limpiar: (i, { q, p }) => limpiar(q, i, p),
  ia_parar: (i, { q }) => Promise.resolve(parar(q, i)),
  ia_pedido: (i, { q }) => estadoPedido(q, i),
  ia_valorar: (i, { q, p }) => valorar(q, i, p),
  ia_verificar: (_, { q }) => verificar(q),
  zip_log: async (i, { q, p }) => { await log(q, 'pacs_zip', `ZIP de ${Number(i.n) || 0} informe(s) PACS descargado`, p); return { ok: true }; },
};
