import { PAGINA_DOC_BASE, type Bloque, type PdfDoc, type PiezaSistema, type PlantillaDoc } from '@ecovita/shared';
import { PAPEL, dmy, fechaLarga } from '../pdf/medidas';

/**
 * doc-3 (Carlos, 18-dic-2026): recetas, órdenes, referimientos e indicaciones con el motor de bloques. Un diseño común
 * para todos los tipos; cada tipo conserva su color, su símbolo y su título. El diseño de siempre pone las piezas de la
 * hoja de siempre en su lugar; el papel lo manda «Reglas y papel» (carta, media carta o A5), no el diseño.
 */
export const PIEZAS_RECETA: PiezaSistema[] = ['medico', 'paciente', 'items', 'vigencia', 'firmas', 'qr', 'banda'];
const sis = (pieza: PiezaSistema): Bloque => ({ tipo: 'sistema', pieza });

/** El diseño de siempre: membrete del médico arriba; paciente, lo indicado y la vigencia; firma, sellos, QR y banda abajo. */
export function disenoReceta(): PlantillaDoc {
  return {
    pagina: { ...PAGINA_DOC_BASE, margenes: { sup: 14, inf: 14, izq: 14, der: 14 }, altoEncabezado: 0, altoPie: 0, tamano: 12, interlineado: 1.15, colorTexto: '#1e293b', colorTitulos: '#1e3a8a' },
    encabezado: [sis('medico')],
    cuerpo: [sis('paciente'), sis('items'), sis('vigencia')],
    pie: [{ tipo: 'columnas', anchos: [74, 26], columnas: [[sis('firmas')], [sis('qr')]] }, sis('banda')],
  };
}

const PAPEL_DOC = { carta: ['carta', 'vertical'], media: ['media_carta', 'vertical'], a5: ['a5', 'vertical'] } as const;

/** El diseño al papel de «Reglas y papel», con su margen de siempre. */
export function alPapel(pl: PlantillaDoc, f: PdfDoc['cfg']['formato']): PlantillaDoc {
  const [papel, orientacion] = PAPEL_DOC[f], m = PAPEL[f][2];
  return { ...pl, pagina: { ...pl.pagina, papel, orientacion, margenes: { sup: m, inf: m, izq: m, der: m } } };
}

/** Los Datos que puede llevar el diseño (además de las piezas). */
export function datosReceta(d: PdfDoc): Record<string, string> {
  const p = d.paciente, m = d.medico, anulada = d.estado === 'anulada';
  return {
    'paciente.nombre': p.nombre, 'paciente.cedula': p.cedula || p.pasaporte, 'paciente.edad': p.edad != null ? `${p.edad} años` : '',
    'paciente.sexo': ({ M: 'Masculino', F: 'Femenino' } as Record<string, string>)[p.sexo ?? ''] ?? '',
    'medico.nombre': `${m.sexo === 'F' ? 'Dra.' : 'Dr.'} ${m.nombre}`.trim(), 'medico.especialidad': m.especialidad, 'medico.exequatur': m.exequatur,
    'documento.numero': d.numero, 'documento.tipo': d.T.titulo, 'documento.fecha': fechaLarga(d.fecha_emision), 'documento.diagnostico': d.diagnostico ?? '',
    'documento.vigencia': anulada ? 'Anulada' : `${d.vig.dias} días · hasta el ${dmy(d.vig.vence)}`, 'documento.vigencia_dias': `${d.vig.dias}`, 'documento.vence': dmy(d.vig.vence),
    'clinica.nombre': d.centro.nombre, 'clinica.rnc': d.centro.rnc, 'clinica.direccion': d.centro.direccion, 'clinica.telefono': d.centro.telefono,
  };
}

