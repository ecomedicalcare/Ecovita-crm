import { z } from 'zod';
import { DATOS_INVALIDOS, celda, idOpcional, siViene, texto } from '../../lib/esquema';

/**
 * N3-03 · Lo que acepta cada acción de /api/consultorio. Guardar y finalizar mandan lo mismo que la consulta de Historia clínica, que
 * da los mensajes de lo obligatorio y recorta cada texto a lo que cabe en la base.
 */
const largo = texto(50_000), corto = texto(1000);
const porClave = (valor: z.ZodType) => z.record(z.string().max(100, DATOS_INVALIDOS), valor, { error: DATOS_INVALIDOS }).refine((v) => Object.keys(v).length <= 200, DATOS_INVALIDOS).nullish();
const consulta = z.object({
  id: idOpcional, hc_id: idOpcional, cerrar: celda, version: corto, fecha_consulta: corto, medico_id: idOpcional, cita_id: idOpcional, tipo_consulta: corto,
  motivo_consulta: largo, enfermedad_actual: largo, tiempo_evolucion: corto, revision_sistemas: largo, signos: porClave(celda), examen_fisico: largo, examen_sistemas: porClave(largo),
  diagnostico_cie10: corto, diagnostico_nombre: corto, tipo_diagnostico: corto, diagnosticos_otros: z.array(z.object({ cie10: corto, nombre: corto }), { error: DATOS_INVALIDOS }).max(200).nullish(),
  plan_tratamiento: largo, indicaciones: largo, proximo_control: corto, notas_privadas: largo, estado_evolucion: corto,
  tratamientos: z.array(z.object({ medicamento: corto, medicamento_id: idOpcional, principio_activo: corto, dosis: corto, via: siViene(corto), frecuencia: corto, duracion: corto, indicaciones: largo }),
    { error: DATOS_INVALIDOS }).max(200).nullish(),
});

export const esquemasConsultorio = {
  atender: z.object({ cita_id: idOpcional, hc_id: idOpcional, paciente_id: idOpcional, otra: celda }),
  guardar: consulta, finalizar: consulta,
  descartar: z.object({ id: idOpcional }),
  evaluacion: z.object({ consulta: idOpcional }),
};
