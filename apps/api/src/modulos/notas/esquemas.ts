import { z } from 'zod';
import { DATOS_INVALIDOS, celda, idOpcional, siViene, texto } from '../../lib/esquema';

/** N3-03 · Lo que acepta cada acción de /api/notas. Lo obligatorio, el saneado del texto y los rangos de los signos los da el servicio. */
const corto = texto(1000), html = texto(500_000);
const ids = z.array(idOpcional, { error: DATOS_INVALIDOS }).max(20_000).nullish();
const filtros = z.object({ q: corto, estado: corto, evol: corto, medico: celda, desde: corto, hasta: corto, adj: celda, orden: corto, origen: corto }, { error: DATOS_INVALIDOS }).nullish();

export const esquemasNotas = {
  // `version` solo se compara si la pantalla la manda
  guardar: z.object({ id: idOpcional, origen: corto, origen_id: idOpcional, fecha: corto, hora: corto, evolucion: corto, proximo_control: corto, subjetivo: html, objetivo: html, analisis: html, plan: html,
    vitales: z.record(z.string().max(100, DATOS_INVALIDOS), celda, { error: DATOS_INVALIDOS }).nullish(), medico_firma_id: idOpcional, version: siViene(corto) }),
  firmar: z.object({ id: idOpcional }),
  adenda: z.object({ id: idOpcional, texto: texto(50_000), motivo: texto(5000) }),
  anular: z.object({ id: idOpcional, motivo: texto(5000) }),
  eliminar: z.object({ id: idOpcional, ids, todo: celda, total: celda, filtros, motivo: texto(5000) }),
  pdf: z.object({ ids, todo: celda, filtros, zip: celda }),
};
