import type { Paso } from './tipos.js';

/** Documentos médicos. */
export const DOCUMENTOS = {
  recetas: [
    ['button:Nueva receta', 'Nueva receta', 'Desde aquí le recetas los medicamentos a tu paciente.'],
    ['button:Nueva indicación', 'Nueva indicación', 'Usa esta para un reposo, una dieta o indicaciones generales.'],
    ['tablist:Filtrar por tipo', 'Los tipos', 'Separa las recetas de los reposos, las dietas y las generales.'],
    ['section:Pulso', 'El pulso', 'Aquí ves lo que se ha emitido, de un vistazo.'],
    ['input:Buscar', 'Buscar', 'Escribe el nombre del paciente y aparece su documento. Al lado filtras por médico, vigencia y fecha.'],
    ['radiogroup:Vista', 'La vista', 'Mira la lista por documento o por paciente.'],
  ],
  ordenes: [
    ['button:Nueva orden', 'Nueva orden', 'Desde aquí pides un estudio, un análisis o un referimiento.'],
    ['tablist:Filtrar por tipo', 'Los tipos', 'Separa los estudios, el laboratorio y los referimientos.'],
    ['section:Pulso', 'El pulso', 'Aquí ves lo que se ha emitido, de un vistazo.'],
    ['input:Buscar', 'Buscar', 'Escribe el nombre del paciente y aparece su orden. Al lado filtras por médico, vigencia y fecha.'],
    ['radiogroup:Vista', 'La vista', 'Mira la lista por documento o por paciente.'],
  ],
  certificados: [
    ['button:Nuevo certificado', 'Nuevo certificado', 'Emite un certificado, con su código QR para verificarlo.'],
    ['a:Plantillas', 'Plantillas', 'Aquí están los textos base de cada tipo de certificado.'],
    ['tablist:Estado', 'El estado', 'Separa los borradores, los activos, los que están por vencer, los vencidos y los anulados.'],
    ['h2:Pulso de certificados', 'El pulso', 'Aquí ves cuántos hay de cada estado y de cada tipo.'],
    ['input:Buscar', 'Buscar', 'Escribe el nombre y aparece el certificado. Debajo filtras por tipo, médico y fecha.'],
    ['button:ZIP', 'Descargar varios', 'Si necesitas varios, descárgalos juntos en un solo archivo.'],
  ],
  documentos_legales: [
    ['button:Nuevo documento', 'Nuevo documento', 'Prepara un consentimiento u otro documento para que lo firmen.'],
    ['tablist:Estado del documento', 'El estado', 'Separa los que están por firmar, los firmados, los revocados y los anulados.'],
    ['section:Pulso del módulo', 'El pulso', 'Esto es lo que espera una firma ahora mismo.'],
    ['input:Buscar documentos', 'Buscar', 'Escribe el nombre del paciente y aparece su documento.'],
  ],
  plantillas: [
    ['tablist:Secciones de Plantillas', 'Las secciones', 'Aquí pasas de las recetas y órdenes a los certificados, los documentos médico-legales, el diseño de la hoja y los correos.'],
    ['section:Este mes', 'Este mes', 'Aquí ves cuánto se ha usado cada plantilla.'],
    ['h2:Tipos y plantillas rápidas', 'Tipos y plantillas', 'Elige un tipo a la izquierda para cambiar su texto, su color y su orden.'],
    ['button:Nueva', 'Nueva', 'Crea un tipo propio del centro.'],
  ],
  vademecum: [
    ['button:Nuevo medicamento', 'Nuevo medicamento', 'Agrega un medicamento al catálogo de las recetas.'],
    ['button:Importar', 'Importar', 'Trae muchos medicamentos desde un archivo.'],
    ['tablist:Vista del catálogo', 'El catálogo', 'Separa los que requieren receta, los de venta libre, los controlados y las fichas incompletas.'],
    ['section:Pulso del catálogo', 'El pulso', 'Aquí ves lo más recetado y qué tan completas están las fichas.'],
    ['input:Buscar', 'Buscar', 'Escribe el nombre o el principio activo.'],
  ],
} satisfies Record<string, readonly Paso[]>;
