import type { Paso } from './tipos.js';

/** Documentos médicos. */
export const DOCUMENTOS = {
  recetas: [
    ['button:Nueva receta', 'Nueva receta', 'Receta medicamentos a un paciente.'],
    ['button:Nueva indicación', 'Nueva indicación', 'Para reposo, dieta o indicaciones generales.'],
    ['tablist:Filtrar por tipo', 'Los tipos', 'Separa las recetas de los reposos, las dietas y las generales.'],
    ['section:Pulso', 'El pulso', 'Lo emitido, de un vistazo.'],
    ['input:Buscar', 'Buscar', 'Encuentra el documento de un paciente. Al lado puedes filtrar por médico, vigencia y fecha.'],
    ['radiogroup:Vista', 'La vista', 'Mira la lista por documento o por paciente.'],
  ],
  ordenes: [
    ['button:Nueva orden', 'Nueva orden', 'Pide un estudio, un laboratorio o un referimiento.'],
    ['tablist:Filtrar por tipo', 'Los tipos', 'Separa los estudios, el laboratorio y los referimientos.'],
    ['section:Pulso', 'El pulso', 'Lo emitido, de un vistazo.'],
    ['input:Buscar', 'Buscar', 'Encuentra la orden de un paciente. Al lado puedes filtrar por médico, vigencia y fecha.'],
    ['radiogroup:Vista', 'La vista', 'Mira la lista por documento o por paciente.'],
  ],
  certificados: [
    ['button:Nuevo certificado', 'Nuevo certificado', 'Emite un certificado, con su código QR para verificarlo.'],
    ['a:Plantillas', 'Plantillas', 'Los textos base de cada tipo de certificado.'],
    ['tablist:Estado', 'El estado', 'Separa los borradores, los activos, los que están por vencer, los vencidos y los anulados.'],
    ['h2:Pulso de certificados', 'El pulso', 'Cuántos hay de cada estado y de cada tipo.'],
    ['input:Buscar', 'Buscar', 'Encuentra un certificado. Debajo filtras por tipo, médico y fecha.'],
    ['button:ZIP', 'Descargar varios', 'Baja varios certificados juntos en un solo archivo.'],
  ],
  documentos_legales: [
    ['button:Nuevo documento', 'Nuevo documento', 'Prepara un consentimiento u otro documento para que lo firmen.'],
    ['tablist:Estado del documento', 'El estado', 'Separa los que están por firmar, los firmados, los revocados y los anulados.'],
    ['section:Pulso del módulo', 'El pulso', 'Lo que espera firma ahora.'],
    ['input:Buscar documentos', 'Buscar', 'Encuentra el documento de un paciente.'],
  ],
  plantillas: [
    ['tablist:Secciones de Plantillas', 'Las secciones', 'Las plantillas de recetas y órdenes, certificados y documentos médico-legales, el diseño de la hoja y los correos.'],
    ['section:Este mes', 'Este mes', 'Cuánto se ha usado cada una.'],
    ['h2:Tipos y plantillas rápidas', 'Tipos y plantillas', 'Elige un tipo a la izquierda para cambiar su texto, su color y su orden.'],
    ['button:Nueva', 'Nueva', 'Crea un tipo propio del centro.'],
  ],
  vademecum: [
    ['button:Nuevo medicamento', 'Nuevo medicamento', 'Agrega un medicamento al catálogo de las recetas.'],
    ['button:Importar', 'Importar', 'Trae muchos medicamentos desde un archivo.'],
    ['tablist:Vista del catálogo', 'El catálogo', 'Separa los que requieren receta, los de venta libre, los controlados y las fichas incompletas.'],
    ['section:Pulso del catálogo', 'El pulso', 'Lo más recetado y qué tan completas están las fichas.'],
    ['input:Buscar', 'Buscar', 'Escribe el nombre o el principio activo.'],
  ],
} satisfies Record<string, readonly Paso[]>;
