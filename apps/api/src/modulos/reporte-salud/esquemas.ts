import { z } from 'zod';
import { DATOS_INVALIDOS, celda, idOpcional, siNo, siViene, texto } from '../../lib/esquema';

/** N3-03 · Lo que acepta cada acción de /api/reporte-salud. Lo obligatorio y los rangos de los umbrales los da el servicio. */
export const TOPE_ADJUNTO = 40 * 1024 * 1024; // el PDF en base64; envio.ts revisa su formato y su peso
const corto = texto(1000), clave = z.string().max(100, DATOS_INVALIDOS);
const edad = siViene(z.number({ error: DATOS_INVALIDOS }).int(DATOS_INVALIDOS).min(0, DATOS_INVALIDOS).max(150, DATOS_INVALIDOS));
const fecha = siViene(z.string({ error: DATOS_INVALIDOS }).regex(/^(\d{4}-\d{2}-\d{2})?$/, 'Una de las fechas no es válida.'));
/** Lo que no viene queda con el valor de siempre (FILTROS_RS0). */
const filtros = z.object({ empresa: siViene(idOpcional), desde: fecha, hasta: fecha, sexo: siViene(z.enum(['', 'M', 'F'], { error: DATOS_INVALIDOS })), edad_desde: edad, edad_hasta: edad,
  estado: siViene(z.enum(['finalizado', 'borrador', 'todos'], { error: DATOS_INVALIDOS })), todas: siViene(z.boolean({ error: DATOS_INVALIDOS })),
  modo: siViene(z.enum(['interno', 'empresa'], { error: DATOS_INVALIDOS })) }, { error: DATOS_INVALIDOS }).nullish();

export const esquemasReporteSalud = {
  umbrales: z.object({ umbrales: z.record(clave, z.union([celda, z.record(clave, celda)]), { error: DATOS_INVALIDOS }).nullish() }),
  emitir: z.object({ filtros, medico_id: idOpcional, recomendaciones: z.array(texto(10_000), { error: DATOS_INVALIDOS }).max(100).nullish() }),
  anular: z.object({ id: idOpcional, motivo: texto(5000) }),
  enviar: z.object({ id: idOpcional, para: texto(5000), plantilla_id: idOpcional, asunto: corto, cuerpo: texto(50_000), copia_admin: siNo, guardar_email: siNo,
    adjunto: z.object({ nombre: corto, b64: texto(TOPE_ADJUNTO) }, { error: DATOS_INVALIDOS }).nullish() }),
  seguimiento: z.object({ evaluacion_id: idOpcional, accion: corto, nota: texto(5000), nivel: corto, accion_txt: texto(5000), motivos: z.array(texto(5000), { error: DATOS_INVALIDOS }).max(100).nullish() }),
};
