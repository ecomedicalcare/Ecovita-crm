import { z } from 'zod';
import { DATOS_INVALIDOS, celda, idOpcional, siViene, texto } from '../../lib/esquema';

/** N3-03 · Lo que acepta cada acción de /api/docmed. Lo obligatorio, sus mensajes y el largo de cada dato los da el servicio. */
export const TOPE_PDF = 12 * 1024 * 1024; // el PDF del correo en base64; envio.ts revisa que lo sea y su peso
const corto = texto(1000), cuerpo = texto(100_000);
const soloId = z.object({ id: idOpcional });
const ids = z.array(idOpcional, { error: DATOS_INVALIDOS }).max(5000).nullish();
const documento = {
  paciente_id: idOpcional, medico_id: idOpcional, fecha_emision: corto, diagnostico: corto,
  signos: z.object({ peso: celda, peso_u: celda, talla: celda, ta: celda, fc: celda, fr: celda, temp: celda, spo2: celda }, { error: DATOS_INVALIDOS }).nullish(),
  medicamentos: z.array(z.object({ vademecum_id: idOpcional, nombre_medicamento: corto, principio_activo: corto, concentracion: corto, forma_farmaceutica: corto, es_controlado: celda, dosis: corto,
    via_administracion: corto, frecuencia: corto, duracion: corto, cantidad_total: corto, instrucciones_esp: texto(5000) }), { error: DATOS_INVALIDOS }).max(200).nullish(),
};

export const esquemasDocmed = {
  emitir: z.object({ ...documento, consulta_id: idOpcional, docs: z.array(z.object({ tipo: corto, cuerpo }), { error: DATOS_INVALIDOS }).max(50).nullish() }),
  editar: z.object({ ...documento, id: idOpcional, cuerpo }),
  repetir: soloId,
  anular: z.object({ id: idOpcional, motivo: texto(5000) }),
  papelera: z.object({ id: idOpcional, ids, motivo: texto(5000) }),
  restaurar: z.object({ id: idOpcional, ids }),
  enviar: z.object({ id: idOpcional, canal: corto, destino: corto, confirmar: siViene(idOpcional), pdf: texto(TOPE_PDF) }),
  zip: z.object({ n: idOpcional }),
};
