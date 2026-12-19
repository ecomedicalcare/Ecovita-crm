/**
 * doc-1: los Datos que puede llevar un documento (reemplazan los marcadores [NOMBRE], [N]…) y un juego de datos
 * FICTICIOS para la vista previa. También el certificado de ejemplo con el que se prueba el motor (carta y media carta).
 */
import { PAGINA_DOC_BASE, type Bloque, type EnLinea, type Marcas, type PlantillaDoc } from './documento-bloques.js';

export type GrupoDato = 'paciente' | 'medico' | 'documento' | 'clinica' | 'envio' | 'cita' | 'estudio' | 'visita';
export type CampoDato = { campo: string; etiqueta: string; ejemplo: string };

export const GRUPOS_DATO: Record<GrupoDato, string> = { paciente: 'Paciente', medico: 'Médico', documento: 'Documento', clinica: 'Clínica', envio: 'Envío', cita: 'Cita', estudio: 'Estudio', visita: 'Visita' };
/** Grupos que solo ofrecen los correos al paciente (el diseñador de documentos no los muestra). */
export const SOLO_CORREO: GrupoDato[] = ['envio', 'cita', 'estudio', 'visita'];

/** Catálogo de Datos con su ejemplo ficticio (nunca datos de un paciente real). */
export const CAMPOS_DATO: CampoDato[] = [
  { campo: 'paciente.nombre', etiqueta: 'Nombre completo', ejemplo: 'Ana María Ejemplo Prueba' },
  { campo: 'paciente.articulo', etiqueta: 'El / la', ejemplo: 'la' },
  { campo: 'paciente.tratamiento', etiqueta: 'Tratamiento (el señor, la niña…)', ejemplo: 'la señora' },
  { campo: 'paciente.letra', etiqueta: 'Letra de género (o / a)', ejemplo: 'a' },
  { campo: 'paciente.primer_nombre', etiqueta: 'Primer nombre', ejemplo: 'Ana' },
  { campo: 'paciente.apellido', etiqueta: 'Apellido', ejemplo: 'Ejemplo Prueba' },
  { campo: 'paciente.cedula', etiqueta: 'Cédula o pasaporte', ejemplo: '000-0000000-0' },
  { campo: 'paciente.edad', etiqueta: 'Edad', ejemplo: '34 años' },
  { campo: 'paciente.sexo', etiqueta: 'Sexo', ejemplo: 'Femenino' },
  { campo: 'paciente.nacimiento', etiqueta: 'Fecha de nacimiento', ejemplo: '12/03/1992' },
  { campo: 'medico.nombre', etiqueta: 'Nombre del médico', ejemplo: 'Dr. Juan Ficticio' },
  { campo: 'medico.especialidad', etiqueta: 'Especialidad', ejemplo: 'Medicina general' },
  { campo: 'medico.exequatur', etiqueta: 'Exequátur', ejemplo: '000-00' },
  { campo: 'documento.numero', etiqueta: 'Número', ejemplo: 'CERT-000123' },
  { campo: 'documento.tipo', etiqueta: 'Tipo de documento', ejemplo: 'Certificado de reposo' },
  { campo: 'documento.fecha', etiqueta: 'Fecha de emisión', ejemplo: '18 de diciembre de 2026' },
  { campo: 'documento.fecha_inicio', etiqueta: 'Desde', ejemplo: '18/12/2026' },
  { campo: 'documento.fecha_fin', etiqueta: 'Hasta', ejemplo: '20/12/2026' },
  { campo: 'documento.diagnostico', etiqueta: 'Diagnóstico', ejemplo: 'faringitis aguda' },
  { campo: 'documento.reposo_dias', etiqueta: 'Días de reposo', ejemplo: '3' },
  { campo: 'documento.tratamiento', etiqueta: 'Tratamiento', ejemplo: 'reposo e hidratación' },
  // doc-3 (Carlos, 18-dic-2026): la vigencia de recetas y órdenes se coloca donde se quiera
  { campo: 'documento.vigencia', etiqueta: 'Vigencia', ejemplo: '30 días · hasta el 17/01/2027' },
  { campo: 'documento.vigencia_dias', etiqueta: 'Días de vigencia', ejemplo: '30' },
  { campo: 'documento.vence', etiqueta: 'Válido hasta', ejemplo: '17/01/2027' },
  { campo: 'clinica.nombre', etiqueta: 'Nombre de la clínica', ejemplo: 'Clínica de Ejemplo' },
  { campo: 'clinica.rnc', etiqueta: 'RNC', ejemplo: '000000000' },
  { campo: 'clinica.direccion', etiqueta: 'Dirección', ejemplo: 'Calle Ficticia 1, Santo Domingo' },
  { campo: 'clinica.telefono', etiqueta: 'Teléfono', ejemplo: '809-000-0000' },
  // doc-5: solo en los correos al paciente (el diseñador de documentos no los ofrece)
  { campo: 'envio.enlace', etiqueta: 'Enlace para ver el documento', ejemplo: 'https://ejemplo.ecognia.app/d/AB12CD' },
  { campo: 'envio.validar', etiqueta: 'Enlace para validar', ejemplo: 'https://ejemplo.ecognia.app/validar/IN-AB12CD' },
  { campo: 'envio.vence', etiqueta: 'Válido hasta', ejemplo: '17/01/2027' },
  { campo: 'envio.vence_frase', etiqueta: 'Frase de vencimiento', ejemplo: 'Vence el 17/01/2027.' },
  { campo: 'envio.cliente', etiqueta: 'Cliente', ejemplo: 'Ana María Ejemplo Prueba' },
  { campo: 'envio.total', etiqueta: 'Total', ejemplo: 'RD$ 1,250.00' },
  { campo: 'envio.destino', etiqueta: 'País de destino', ejemplo: 'España' },
  // doc-5b: avisos de la Agenda
  { campo: 'cita.fecha', etiqueta: 'Fecha de la cita', ejemplo: 'lunes, 21 de diciembre de 2026' },
  { campo: 'cita.fecha_corta', etiqueta: 'Fecha corta', ejemplo: '21/12/2026' },
  { campo: 'cita.hora', etiqueta: 'Hora', ejemplo: '9:30 AM' },
  { campo: 'cita.estudio', etiqueta: 'Estudio o servicio', ejemplo: 'Consulta general' },
  { campo: 'cita.medico', etiqueta: 'Médico de la cita', ejemplo: 'Dr. Juan Ficticio' },
  { campo: 'cita.etiqueta', etiqueta: 'Nombre del recordatorio', ejemplo: 'Recordatorio de mañana' },
  { campo: 'cita.fecha_anterior', etiqueta: 'Fecha anterior', ejemplo: 'viernes, 18 de diciembre de 2026' },
  { campo: 'cita.hora_anterior', etiqueta: 'Hora anterior', ejemplo: '3:00 PM' },
  // doc-5c: informes de PACS (con varios estudios en un envío, cada Dato los junta: «A y B»)
  { campo: 'estudio.numero', etiqueta: 'Número del estudio', ejemplo: 'PACS-2026-000124' },
  { campo: 'estudio.tipo', etiqueta: 'Tipo de estudio', ejemplo: 'Sonografía abdominal' },
  { campo: 'estudio.modalidad', etiqueta: 'Modalidad', ejemplo: 'ECO' },
  { campo: 'estudio.lista', etiqueta: 'Lista de estudios', ejemplo: '• Sonografía abdominal (PACS-2026-000124)\n• Radiografía de tórax (PACS-2026-000125)' },
  // qr-2a (V5): el ticket de acceso al portal del paciente
  { campo: 'visita.numero', etiqueta: 'Número de visita', ejemplo: 'V-2026-000123' },
  { campo: 'visita.clave', etiqueta: 'Clave de acceso', ejemplo: 'K7MP-4XQ9' },
  { campo: 'visita.vence', etiqueta: 'La clave vence', ejemplo: '18/03/2027' },
];

export const grupoDe = (campo: string) => campo.split('.')[0] as GrupoDato;
export const etiquetaDato = (campo: string) => CAMPOS_DATO.find((c) => c.campo === campo)?.etiqueta ?? campo;

/** Datos ficticios por campo, para la vista previa y las pruebas. */
export const DATOS_EJEMPLO: Record<string, string> = Object.fromEntries(CAMPOS_DATO.map((c) => [c.campo, c.ejemplo]));

const tx = (v: string, m?: Marcas): EnLinea => (m ? { t: 'texto', v, m } : { t: 'texto', v });
const dato = (campo: string, b = false): EnLinea => (b ? { t: 'dato', campo, m: { b: true } } : { t: 'dato', campo });
const p = (contenido: EnLinea[], alin?: 'izq' | 'centro' | 'der' | 'just'): Bloque => (alin ? { tipo: 'parrafo', alin, contenido } : { tipo: 'parrafo', contenido });

/** Certificado médico de ejemplo armado con bloques (la prueba de doc-1). */
export function certificadoEjemplo(papel: 'carta' | 'media_carta' = 'carta'): PlantillaDoc {
  const media = papel === 'media_carta';
  return {
    pagina: { ...PAGINA_DOC_BASE, papel, orientacion: media ? 'horizontal' : 'vertical', altoEncabezado: media ? 24 : 32, altoPie: media ? 10 : 18,
      margenes: media ? { sup: 8, inf: 8, izq: 16, der: 16 } : PAGINA_DOC_BASE.margenes, tamano: media ? 10 : 11 },
    encabezado: [
      { tipo: 'columnas', columnas: [
        [{ tipo: 'imagen', fuente: 'logo', ancho: media ? 28 : 36, alin: 'izq' }],
        [p([dato('clinica.nombre', true)], 'der'), p([dato('clinica.direccion')], 'der'), p([tx('Tel. '), dato('clinica.telefono'), tx(' · RNC '), dato('clinica.rnc')], 'der')],
      ] },
      { tipo: 'linea', estilo: 'raya' },
    ],
    cuerpo: [
      { tipo: 'titulo', nivel: 1, alin: 'centro', contenido: [tx('CERTIFICADO MÉDICO')] },
      p([tx('N.° '), dato('documento.numero', true)], 'der'),
      p([tx('Por medio de la presente se certifica que '), dato('paciente.articulo'), tx(' paciente '), dato('paciente.nombre', true), tx(', portador(a) de la cédula '),
        dato('paciente.cedula'), tx(', de '), dato('paciente.edad'), tx(', fue evaluado(a) en esta consulta y presenta '), dato('documento.diagnostico', true),
        tx(', por lo que se le indica reposo de '), dato('documento.reposo_dias', true), tx(' días, desde el '), dato('documento.fecha_inicio'), tx(' hasta el '), dato('documento.fecha_fin'), tx('.')], 'just'),
      p([tx('Se expide a solicitud de la parte interesada, en Santo Domingo, el '), dato('documento.fecha'), tx('.')], 'just'),
      { tipo: 'espacio', alto: media ? 1 : 18 },
      { tipo: 'imagen', fuente: 'firma', ancho: media ? 26 : 44, alin: 'centro' },
      { tipo: 'linea', estilo: 'puntos' },
      p([dato('medico.nombre', true)], 'centro'),
      p([dato('medico.especialidad'), tx(' · Exequátur '), dato('medico.exequatur')], 'centro'),
    ],
    pie: [p([tx('Página ', { tam: 8 }), { t: 'pagina', m: { tam: 8 } }, tx(' · Documento válido solo con firma y sello.', { tam: 8 })], 'centro')],
  };
}
