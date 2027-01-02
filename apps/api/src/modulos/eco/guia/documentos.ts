import type { Tema } from '../motor';

const rec = { modulo: 'recetas', permiso: 'puede_ver_indicaciones' } as const;
const ord = { modulo: 'ordenes', permiso: 'puede_ver_indicaciones' } as const;
const cer = { modulo: 'certificados', permiso: 'puede_ver_certificados' } as const;
const leg = { modulo: 'documentos_legales', permiso: 'puede_ver_documentos_legales' } as const;
const pla = { modulo: 'plantillas', permiso: ['puede_cfg_indicaciones', 'puede_editar_certificados', 'puede_gestionar_plantillas_doc'] } as const;
const vad = { modulo: 'vademecum', permiso: 'puede_ver_vademecum' } as const;
const REC = { tipo: 'ir', ruta: '/recetas', txt: 'Abrir Recetas' } as const;
const ORD = { tipo: 'ir', ruta: '/ordenes', txt: 'Abrir Órdenes' } as const;
const CER = { tipo: 'ir', ruta: '/certificados', txt: 'Abrir Certificados' } as const;
const LEG = { tipo: 'ir', ruta: '/medico-legales', txt: 'Abrir Médico-legales' } as const;
const PLA = { tipo: 'ir', ruta: '/plantillas', txt: 'Abrir Plantillas' } as const;
const VAD = { tipo: 'ir', ruta: '/vademecum', txt: 'Abrir Vademécum' } as const;

/** eco-4 · Guía de los documentos médicos. */
export const DOCUMENTOS: Tema[] = [
  { ...rec, id: 'recetas.crear', titulo: 'Hacer una receta', permiso: 'puede_crear_indicaciones',
    frases: ['hacer una receta', 'nueva receta', 'recetar un medicamento', 'emitir una receta', 'indicar medicamentos a un paciente', 'indicarle un medicamento a un paciente', 'mandar una medicina a un paciente', 'receta medica'],
    texto: 'Sale con su código QR para que la farmacia la verifique.',
    pasos: ['En Recetas pulsa **Nueva receta** y elige al paciente y al médico que firma.', 'Busca cada medicamento en el Vademécum, o usa **Escribir a mano**.', 'Revisa la dosis, confirma que es de ese paciente y emítela. Ahí mismo la imprimes o la envías.'],
    acciones: [REC], relacionadas: ['recetas.enviar', 'recetas.repetir', 'vademecum.crear'] },
  { ...rec, id: 'recetas.indicacion', titulo: 'Indicar reposo, dieta o algo general', permiso: 'puede_crear_indicaciones',
    frases: ['indicar una dieta', 'indicaciones generales para un paciente', 'nueva indicacion', 'hoja de reposo', 'indicaciones de preparacion para un estudio'],
    texto: 'En Recetas pulsa **Nueva indicación** y elige si es reposo, dieta o general. Trae un texto base que puedes cambiar.',
    acciones: [REC], relacionadas: ['recetas.crear', 'certificados.crear'] },
  { ...rec, id: 'recetas.enviar', titulo: 'Enviar o imprimir una receta', permiso: 'puede_ver_indicaciones',
    frases: ['mandarle la receta al paciente por whatsapp', 'enviar la receta al paciente', 'enviar la receta por correo', 'mandar una receta por whatsapp', 'imprimir una receta', 'enviar la orden por correo', 'reimprimir una receta', 'receta en pdf'],
    texto: 'Busca el documento y en su menú usa **Ver / imprimir PDF** o **Enviar al paciente…** (correo, WhatsApp o SMS). En Órdenes es igual. Para imprimir varias juntas, márcalas y pulsa **Imprimir juntos**.',
    acciones: [REC, ORD], relacionadas: ['recetas.repetir'] },
  { ...rec, id: 'recetas.repetir', titulo: 'Repetir una receta', permiso: 'puede_crear_indicaciones',
    frases: ['repetir una receta', 'la misma receta de la vez pasada', 'renovar una receta', 'receta vencida', 'volver a dar la misma receta'],
    texto: 'Busca la receta anterior, abre su menú y pulsa **Repetir con la fecha de hoy**. Sale una nueva igual, con su propio número.',
    acciones: [REC], relacionadas: ['recetas.crear', 'recetas.anular'] },
  { ...rec, id: 'recetas.anular', titulo: 'Corregir o anular una receta', permiso: ['puede_editar_indicaciones', 'puede_eliminar_indicaciones'],
    frases: ['anular una receta', 'corregir una receta', 'editar una receta', 'me equivoque en una receta', 'borrar una receta', 'anular una orden medica'],
    texto: 'En el menú del documento, **Editar** la corrige y **Anular** la deja sin validez con su motivo: quien escanee su QR verá que está anulada. Si la mandas a la papelera, la recuperas con **Deshacer** o desde el menú **⋯**, en **Ver la papelera**. Si no te sale, avisa a quien administra el sistema.',
    acciones: [REC, ORD], relacionadas: ['recetas.repetir'] },

  { ...ord, id: 'ordenes.crear', titulo: 'Hacer una orden de estudio o laboratorio', permiso: 'puede_crear_indicaciones',
    frases: ['hacer una orden', 'orden de laboratorio', 'mandar a hacer analisis', 'mandar a hacer una sonografia', 'orden para una radiografia', 'orden de sonografia', 'pedir un estudio a un paciente', 'nueva orden medica', 'indicar laboratorios', 'pedir una sonografia', 'pedir laboratorios', 'ordenar un laboratorio', 'pedir un estudio'],
    texto: 'En Órdenes van los estudios de imagen, los laboratorios y los referimientos.',
    pasos: ['En Órdenes pulsa **Nueva orden** y elige al paciente y al médico que firma.', 'Elige si es de imagen, laboratorio o referimiento. Puedes hacer varias a la vez.', 'Toca los estudios de la plantilla o escribe los que falten y emítela.'],
    acciones: [ORD], relacionadas: ['ordenes.referir', 'recetas.enviar'] },
  { ...ord, id: 'ordenes.referir', titulo: 'Referir a un paciente', permiso: 'puede_crear_indicaciones',
    frases: ['referir a un paciente', 'hacer un referimiento', 'mandar al paciente a un especialista', 'carta de referimiento'],
    texto: 'Es una orden: en Órdenes pulsa **Nueva orden**, elige **Referimiento**, escribe a qué especialista va y por qué, y emítela.',
    acciones: [ORD], relacionadas: ['ordenes.crear'] },

  { ...cer, id: 'certificados.crear', titulo: 'Hacer un certificado médico', permiso: 'puede_crear_certificados',
    frases: ['justificante para el trabajo', 'hacer un certificado medico', 'nuevo certificado', 'certificado de buena salud', 'certificado laboral', 'certificado de incapacidad', 'certificado de reposo', 'certificado para viajar', 'certificado escolar', 'certificado medico para un paciente', 'certificado medico', 'constancia medica', 'constancia para el trabajo', 'justificante medico', 'excusa medica', 'papel para el trabajo'],
    texto: 'Sale numerado, con la firma del médico y un QR para verificarlo.',
    pasos: ['Pulsa **Nuevo certificado** y elige al paciente, al médico y el tipo.', 'El texto se llena solo con la plantilla; revisa lo que marque en rojo.', 'Emítelo. Después lo imprimes o lo envías por correo o WhatsApp.'],
    acciones: [CER], relacionadas: ['certificados.enviar', 'certificados.renovar', 'certificados.idioma'] },
  { ...cer, id: 'certificados.enviar', titulo: 'Enviar o imprimir un certificado',
    frases: ['enviar un certificado', 'imprimir un certificado', 'mandar el certificado por correo', 'mandar el certificado por whatsapp', 'descargar varios certificados juntos'],
    texto: 'En la fila del certificado usa **Ver PDF** para imprimirlo, o en su menú **Enviar por correo** o **Enviar por WhatsApp**. Para bajar muchos de una vez, usa **ZIP**.',
    acciones: [CER], relacionadas: ['general.qr'] },
  { ...cer, id: 'certificados.renovar', titulo: 'Renovar o anular un certificado', permiso: ['puede_crear_certificados', 'puede_anular_certificados'],
    frases: ['renovar un certificado', 'certificado vencido', 'anular un certificado', 'corregir un certificado', 'certificados por vencer'],
    texto: 'Las pestañas **Por vencer** y **Vencidos** dicen cuáles tocan. **Renovar** hace uno nuevo con los mismos datos. En el menú, **Anular…** lo deja sin validez con su motivo.',
    acciones: [CER], relacionadas: ['certificados.crear'] },
  { ...cer, id: 'certificados.idioma', titulo: 'Certificado en otro idioma o con apostilla', permiso: 'puede_crear_certificados',
    exige: /certific|apostill/, frases: ['traducir un certificado', 'certificado en ingles', 'certificado en ingles para viajar', 'certificado en otro idioma', 'apostillar un certificado', 'apostilla'],
    texto: 'Al hacerlo eliges el **Idioma del certificado**. Si ya está hecho, en su menú usa **Traducir**. Los que llevan apostilla se siguen en la pestaña **Apostillas**.',
    acciones: [CER], relacionadas: ['certificados.crear'] },

  { ...leg, id: 'legales.crear', titulo: 'Hacer firmar un consentimiento', permiso: 'puede_crear_documentos_legales',
    frases: ['consentimiento informado', 'hacer un consentimiento', 'firmar un consentimiento', 'el paciente firma un consentimiento', 'documento para que el paciente firme', 'el paciente tiene que firmar un documento', 'nuevo documento medico legal', 'autorizacion de un procedimiento', 'firmar un documento'],
    texto: 'El paciente firma en la pantalla y queda sellado con fecha y hora.',
    pasos: ['En Médico-legales pulsa **Nuevo documento** y elige al paciente y el tipo.', 'Elige cómo firma: aquí en el pad, o en otro equipo con **Modo paciente**.', 'El paciente lee, confirma y firma. Si es menor o no puede, firma su representante.', 'Queda en **Firmados**, con su PDF sellado.'],
    acciones: [LEG], relacionadas: ['legales.pendientes', 'legales.revocar'] },
  { ...leg, id: 'legales.pendientes', titulo: 'Documentos que faltan por firmar',
    frases: ['documentos por firmar', 'consentimientos sin firmar', 'que falta por firmar el paciente', 'consentimientos pendientes', 'consentimientos que faltan por firmar'],
    texto: 'Están en Médico-legales, pestaña **Por firmar**. En su menú, **Firmar con el pad** abre la firma ahí mismo.',
    acciones: [LEG], relacionadas: ['legales.crear'] },
  { ...leg, id: 'legales.revocar', titulo: 'Revocar o entregar un consentimiento', permiso: 'puede_crear_documentos_legales',
    frases: ['revocar un consentimiento', 'el paciente se arrepintio del consentimiento', 'entregar copia del consentimiento', 'enviar el consentimiento al paciente'],
    texto: 'En el menú del documento, **Revocar consentimiento** lo deja sin efecto con su motivo, sin borrar lo firmado. Para darle su copia usa **Entregar al paciente** o **Enviar por correo**.',
    acciones: [LEG], relacionadas: ['legales.crear'] },

  { ...pla, id: 'plantillas.editar', titulo: 'Cambiar una plantilla',
    frases: ['cambiar una plantilla', 'editar la plantilla de un certificado', 'cambiar el texto de la receta', 'modificar el modelo de un documento', 'crear una plantilla nueva', 'plantilla de consentimiento'],
    texto: 'En **Plantillas** cada tipo de documento tiene su sección. Elige uno, cambia el texto y guarda; al lado ves cómo queda. Lo que ya emitiste no cambia.',
    acciones: [PLA], relacionadas: ['plantillas.hoja', 'plantillas.correos'] },
  { ...pla, id: 'plantillas.hoja', titulo: 'Cambiar el diseño de la hoja', permiso: ['puede_cfg_indicaciones', 'puede_cfg_pacs', 'puede_cfg_evaluaciones', 'puede_gestionar_plantillas_doc'],
    frases: ['cambiar el diseno de la hoja', 'cambiar el membrete', 'mover el logo en los documentos', 'tamano del papel de la receta', 'receta en media carta', 'diseno de los documentos'],
    texto: 'En Plantillas › **Diseño de la hoja** mueves el logo, los datos y la firma viendo la hoja. Prueba con **Guardar borrador** y, cuando te guste, pulsa **Publicar**. El papel de las recetas está en **Reglas y papel**.',
    acciones: [PLA], relacionadas: ['cfg.logo', 'plantillas.editar'] },
  { ...pla, id: 'plantillas.correos', titulo: 'Cambiar los mensajes que recibe el paciente',
    frases: ['cambiar el correo que recibe el paciente', 'texto del mensaje de whatsapp de la receta', 'plantillas de correo', 'mensaje que llega con la receta'],
    texto: 'Los correos se cambian en Plantillas, en la sección de **Correos**. El mensaje que acompaña a las recetas y órdenes está en **Enviar al paciente**.',
    acciones: [PLA], relacionadas: ['plantillas.editar', 'cfg.correo'] },

  { ...vad, id: 'vademecum.crear', titulo: 'Agregar un medicamento', permiso: 'puede_gestionar_vademecum',
    frases: ['agregar un medicamento', 'falta un medicamento', 'agregar un medicamento al vademecum', 'nuevo medicamento', 'no encuentro un medicamento para recetar', 'el medicamento no esta en la lista', 'editar un medicamento', 'desactivar un medicamento'],
    texto: 'En Vademécum pulsa **Nuevo medicamento**: nombre, principio activo, forma, presentación y la posología que sugieres. Desde ese momento sale al recetar. Para cambiarlo o sacarlo de la lista, usa el menú de su fila.',
    acciones: [VAD], relacionadas: ['vademecum.importar', 'recetas.crear'] },
  { ...vad, id: 'vademecum.importar', titulo: 'Traer medicamentos desde Excel', permiso: 'puede_gestionar_vademecum',
    frases: ['importar medicamentos', 'subir medicamentos desde excel', 'cargar lista de medicamentos', 'traer el catalogo de medicamentos'],
    texto: 'En Vademécum pulsa **Importar**, baja la **Plantilla de importación**, llénala y súbela. Antes de guardar te enseña cuáles son nuevos, cuáles ya existen y cuáles tienen error.',
    acciones: [VAD], relacionadas: ['vademecum.crear'] },
];
