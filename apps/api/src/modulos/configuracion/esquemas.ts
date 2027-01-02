import { z } from 'zod';
import { celda, DATOS_INVALIDOS, idOpcional, numero, siNo, texto } from '../../lib/esquema';

/**
 * N3-03 · Lo que acepta cada acción de /api/configuracion. Los `ajustes` llegan solo con lo que cambió: el servicio recorre su
 * lista de claves (shared) y limpia cada valor, así que aquí se acota la cantidad y el nombre, y no se toca lo que falta.
 */
export const TOPE_IMAGEN_CFG = 4 * 1024 * 1024;
const ajustes = z.record(z.string().max(100, DATOS_INVALIDOS), z.unknown(), { error: DATOS_INVALIDOS }).refine((v) => Object.keys(v).length <= 1000, DATOS_INVALIDOS).nullish();
const nada = z.object({});
const canal = z.object({ canal: texto(40), slot: numero, para: texto(300) });
const accion = z.object({ id: idOpcional, accion: texto(40) });

export const esquemasConfiguracion = {
  guardar_clinica: z.object({ ajustes }),
  subir_imagen: z.object({ clave: texto(100), b64: texto(TOPE_IMAGEN_CFG) }),
  quitar_imagen: z.object({ clave: texto(100) }),
  sello_legal: z.object({ mostrar: celda, mm: celda }),
  guardar_horarios: z.object({
    dias: z.array(z.object({ dia: numero, activo: siNo, inicio: texto(10), fin: texto(10), pausaInicio: texto(10), pausaFin: texto(10), max: numero })).max(50).nullish(),
    feriados: z.object({ cambios: z.array(z.object({ id: idOpcional, activo: siNo })).max(2000).nullish(), borrar: z.array(idOpcional).max(2000).nullish(),
      nuevos: z.array(z.object({ fecha: texto(40), nombre: texto(500), tipo: texto(20), cierre: texto(10) })).max(500).nullish() }).nullish(),
    params: ajustes }),
  guardar_turnos: z.object({ ajustes }),
  enlace_turnos: nada, prueba_turnos: nada, verificar_whatsapp: nada, probar_resumen: nada,
  guardar_seccion: z.object({ tab: texto(60), ajustes }),
  deshacer: z.object({ id: idOpcional }),
  accion_seguridad: z.object({ accion: texto(40), id: celda }), // el id es un número o la familia de la sesión
  probar_canal: z.object({ canal: texto(40), para: texto(300) }),
  guardar_prefijos: z.object({ valores: ajustes }),
  probar_proveedor: canal, reactivar_proveedor: canal,
  guardar_impuesto: z.object({ id: idOpcional, codigo: texto(100), nombre: texto(500), tipo: texto(40), tasa: numero, aplica_a: texto(40), nota: texto(2000) }),
  accion_impuesto: z.object({ id: idOpcional, accion: texto(40), valor: siNo }),
  recurso_guardar: z.object({ id: idOpcional, nombre: texto(500), tipo: texto(20), notas: texto(2000), activo: siNo }),
  ncf_guardar: z.object({ id: idOpcional, ncf_tipo_id: idOpcional, desde: numero, hasta: numero, vence_el: texto(40), alerta_agot: numero, autorizacion: texto(300), nota: texto(2000) }),
  ncf_accion: accion,
  ncf_tipo: z.object({ id: idOpcional, activo: siNo }),
  ncf_anular: z.object({ desde: texto(60), hasta: texto(60), motivo: texto(40), fecha: texto(40), nota: texto(2000) }),
  sucursal_guardar: z.object({ id: idOpcional, codigo: texto(100), nombre: texto(500), direccion: texto(1000), telefono: texto(200), correo: texto(500), almacen_id: idOpcional, centro_costo_id: idOpcional, principal: siNo }),
  tipo_vendedor_guardar: z.object({ id: idOpcional, nombre: texto(500) }),
  vendedor_guardar: z.object({ id: idOpcional, usuario_id: idOpcional, nombre: texto(500), tipo_id: idOpcional, sucursal_id: idOpcional }),
  sucursales_accion: z.object({ que: texto(40), id: idOpcional, accion: texto(40) }),
};
