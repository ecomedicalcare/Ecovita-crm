import { z } from 'zod';
import { DATOS_INVALIDOS, celda, idOpcional, siViene, texto } from '../../lib/esquema';

/** N3-03 · Lo que acepta cada acción de /api/medico-legales. Lo obligatorio, las firmas (PNG) y el saneado del texto los revisa el servicio. */
export const TOPE_PDF_DL = 18 * 1024 * 1024; // el PDF del correo en base64
const corto = texto(1000), firma = texto(3_000_000);
const ids = z.union([z.array(idOpcional).max(20_000), z.string().max(50_000)], { error: DATOS_INVALIDOS }).nullish();
const lista = z.union([z.array(texto(2000)).max(500), z.string().max(100_000)], { error: DATOS_INVALIDOS }).nullish();
const motivo = z.object({ doc_id: idOpcional, motivo: texto(5000) });

export const esquemasMedicoLegales = {
  crear_pendiente: z.object({ patient_id: idOpcional, eval_id: idOpcional, template_id: idOpcional, slug: corto, procedimiento: corto, medico_id: idOpcional }),
  // Sin `procedimiento`, el pendiente conserva el suyo
  firmar: z.object({ doc_id: idOpcional, patient_id: idOpcional, template_id: idOpcional, eval_id: idOpcional, medico_id: idOpcional, procedimiento: siViene(corto), firma_paciente: firma,
    nombre_paciente_firmado: corto, firmante_tipo: corto, firmante_nombre: corto, firmante_cedula: corto, firmante_parentesco: corto, testigo_nombre: corto, testigo_cedula: corto, firma_testigo: firma,
    puntos_confirmados: lista, modo_firma: corto, lectura_seg: celda }),
  evento: z.object({ doc_id: idOpcional, tipo: corto }),
  revocar: motivo, anular: motivo,
  // Un filtro que no se conozca sigue hasta el servicio: quitarlo en silencio ampliaría lo que se borra
  papelera: z.object({ ids, doc_id: idOpcional, todos: celda, q: corto, estado: corto, tipo: celda, proc: corto, medico: celda, desde: corto, hasta: corto, firmante: corto, modo: corto, paciente: celda })
    .catchall(celda),
  restaurar: z.object({ ids }),
  correo: z.object({ doc_id: idOpcional, email: corto, pdf: texto(TOPE_PDF_DL) }),
  zip_log: z.object({ n: idOpcional }),
  guardar_plantilla: z.object({ id: idOpcional, nombre: corto, slug: corto, orden: celda, descripcion: texto(5000), palabras_clave: texto(5000), puntos: lista, puntos_confirmar: texto(100_000),
    requiere_lectura: celda, contenido_html: texto(2_000_000) }),
  plantilla_orden: z.object({ ids }),
  plantilla_activa: z.object({ id: idOpcional, activo: celda }),
  eliminar_plantilla: z.object({ id: idOpcional }),
};
