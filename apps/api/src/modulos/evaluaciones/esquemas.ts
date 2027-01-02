import { z } from 'zod';
import { DATOS_INVALIDOS, celda, idOpcional, siNo, siViene, texto } from '../../lib/esquema';

/**
 * N3-03 · Lo que acepta cada acción de /api/evaluaciones. Los campos del formulario, sus rangos y los datos ampliados los conoce y
 * limpia el servicio (`revisarEval`, `valoresGuardar`, `limpiarExtraEval`): aquí solo se revisa su forma, para no perder ninguno.
 */
export const TOPE_ENVIO = 40 * 1024 * 1024; // los PDF o el ZIP en base64; envios.ts revisa su formato y su peso
const corto = texto(1000);
const clave = z.string().max(100, DATOS_INVALIDOS);
const pocas = (v: object) => Object.keys(v).length <= 500;
/** Un campo del formulario: dato suelto; el más largo es la firma del paciente, en base64. */
const campo = z.union([z.string().max(3_000_000, 'Uno de los textos enviados es demasiado largo.'), z.number(), z.boolean()], { error: DATOS_INVALIDOS }).nullish();
const ids = z.union([z.array(idOpcional).max(5000), z.string().max(50_000)], { error: DATOS_INVALIDOS }).nullish();
/** Los filtros de la lista. Uno que no se conozca sigue hasta el servicio: quitarlo en silencio ampliaría lo que se elige o se borra. */
const filtros = z.object({ tab: celda, estado: celda, vigencia: celda, q: celda, medico: celda, empresa: celda, desde: celda, hasta: celda }).catchall(celda);
const lote = { ids, todo: siNo, f: filtros.nullish() };
const adjunto = z.object({ nombre: corto, b64: texto(TOPE_ENVIO) }, { error: DATOS_INVALIDOS }).nullish();
const soloId = z.object({ id: idOpcional });

export const esquemasEvaluaciones = {
  // `version` solo se compara si la pantalla la manda
  guardar: z.object({ id: idOpcional, paciente_id: idOpcional, estado: corto, valores: z.record(clave, campo, { error: DATOS_INVALIDOS }).refine(pocas, DATOS_INVALIDOS).nullish(),
    extra: z.record(clave, z.unknown(), { error: DATOS_INVALIDOS }).refine(pocas, DATOS_INVALIDOS).nullish(),
    motivo: z.object({ cat: z.array(corto).max(100), op: z.array(corto).max(200), txt: z.record(clave, texto(10_000)) }, { error: DATOS_INVALIDOS }).nullish(),
    peso_unidad: corto, medico_firma_id: idOpcional, empresa_id: idOpcional, vigencia_dias: celda, actividad_fisica: corto, aptitud: corto, guardar_empresa: siNo, version: siViene(corto) }),
  eliminar: soloId, quitar_archivo: soloId, extraer: soloId, extraer_ia: soloId,
  eliminar_masivo: z.object({ ids }),
  eliminar_todo: filtros,
  pdf_log: z.object({ id: idOpcional, tipo: corto }),
  enviar_correo: z.object({ id: idOpcional, destino: corto, asunto: corto, cuerpo: texto(50_000), adjuntos: z.array(adjunto, { error: DATOS_INVALIDOS }).max(10).nullish() }),
  enviar_whatsapp: z.object({ id: idOpcional, destino: corto }),
  zip_ids: z.object(lote), empresas_previa: z.object(lote),
  zip_log: z.object({ n: idOpcional }),
  empresa_enviar: z.object({ ...lote, empresa_id: idOpcional, para: texto(5000), plantilla_id: idOpcional, adjunto, confirmo: siNo, copia_admin: siNo, guardar_email: siNo }),
  reabrir: z.object({ id: idOpcional, motivo: texto(5000) }),
  umbrales: z.object({ umbrales: z.record(clave, z.union([celda, z.array(celda).max(10)]), { error: DATOS_INVALIDOS }).refine(pocas, DATOS_INVALIDOS).nullish() }),
  subcategoria: z.object({ id: idOpcional, genera: siNo }),
  ia_config: z.object({ activa: siNo }),
};
