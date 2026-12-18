import { PAGINA_DOC_BASE, type Bloque, type PiezaSistema, type PlantillaDoc } from '@ecovita/shared';

/**
 * doc-2 (F2): el diseño por defecto REPRODUCE el certificado de siempre: membrete arriba; título, texto, aviso legal,
 * datos del paciente y signos vitales en el cuerpo; firmas y sellos con el QR al lado y la banda del centro en el pie.
 * F1: es uno por idioma (lo comparten los 6 tipos; cada tipo cambia solo su texto). F5: carta o media carta. En media
 * carta el membrete y las firmas van dentro del cuerpo (primera y última hoja) y el pie lleva solo la banda: si no, el
 * encabezado y el pie de cada hoja dejarían casi sin espacio al texto.
 */
export const PIEZAS_CERT: PiezaSistema[] = ['membrete', 'centro', 'estado', 'titulo', 'texto', 'legal', 'paciente', 'signos', 'firmas', 'qr', 'banda'];
const sis = (pieza: PiezaSistema): Bloque => ({ tipo: 'sistema', pieza });
const CUERPO: Bloque[] = [sis('titulo'), sis('texto'), sis('legal'), sis('paciente'), sis('signos')];
const FIRMAS: Bloque = { tipo: 'columnas', anchos: [74, 26], columnas: [[sis('firmas')], [sis('qr')]] };

export function disenoBase(papel: 'carta' | 'media_carta' = 'carta'): PlantillaDoc {
  const media = papel === 'media_carta';
  return {
    pagina: { ...PAGINA_DOC_BASE, papel, orientacion: media ? 'horizontal' : 'vertical', margenes: media ? { sup: 8, inf: 8, izq: 12, der: 12 } : { sup: 15, inf: 15, izq: 15, der: 15 },
      altoEncabezado: 0, altoPie: 0, letra: 'sistema', tamano: 10, interlineado: 1.7, colorTexto: '#1e293b', colorTitulos: '#1e3a8a', marco: 'ninguno' },
    ...(media ? { encabezado: [], cuerpo: [sis('membrete'), ...CUERPO, FIRMAS], pie: [sis('banda')] } : { encabezado: [sis('membrete')], cuerpo: CUERPO, pie: [FIRMAS, sis('banda')] }),
  };
}

/** Al cambiar de papel: si las zonas siguen como las de por defecto del otro papel, pasan a las del nuevo. */
export function cambiarPapel(pl: PlantillaDoc, papel: 'carta' | 'media_carta'): PlantillaDoc {
  const otro = disenoBase(papel === 'carta' ? 'media_carta' : 'carta'), nuevo = disenoBase(papel);
  const zonas = (p: PlantillaDoc) => JSON.stringify([p.encabezado, p.cuerpo, p.pie]);
  const pagina = { ...pl.pagina, papel: nuevo.pagina.papel, orientacion: nuevo.pagina.orientacion, margenes: nuevo.pagina.margenes };
  return zonas(pl) === zonas(otro) ? { ...nuevo, pagina } : { ...pl, pagina };
}
