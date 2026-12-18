import type { OpcionesDibujo, PdfCert, PiezaSistema, PlantillaDoc } from '@ecovita/shared';
import { urlArchivo } from '@/lib/archivos';
import { paginarDocumento, type Paginado } from '@/kit/documento/paginar';
import { CSS_MPDF } from '../pdf/estilo';
import { registrarTextos } from '../pdf/otros';
import { alerta, estadoSuelto, legal, membrete, paciente, signos, textoPartes, titulo } from '../pdf/piezas';
import { bandaSuelta, firmas, qr } from '../pdf/piezasPie';
import { cedulaRD, dmy, dmyHm, etq } from '../pdf/textos';
import { disenoBase } from './base';

/**
 * doc-2: el certificado dibujado con el motor de bloques. Las piezas del sistema son las MISMAS del certificado de
 * siempre (pdf/piezas.ts), así se ven igual; el diseño solo decide dónde va cada una. Lo usan la vista, el PDF y el correo.
 */
export const CSS_CERT = `${CSS_MPDF}
html{background:#e5eaf2}body{background:transparent}.hoja{background:#fff}
.doc-cols:has(>div>.doc-sis--firmas){align-items:end;gap:0;border-top:1px solid #cbd5e1;padding-top:8px}.doc-cuerpo .doc-cols:has(>div>.doc-sis--firmas){margin-top:10px}
.doc-sis--qr{text-align:center;padding-bottom:10px}.doc-sis--membrete .membrete-table{margin-bottom:10px}`;

export function piezasCert(c: PdfCert): Partial<Record<PiezaSistema, string | string[]>> {
  registrarTextos(c.idioma, c.trad);
  const q = qr(c);
  return { membrete: membrete(c), centro: membrete(c, false), estado: estadoSuelto(c), titulo: titulo(c), texto: textoPartes(c), legal: legal(c),
    paciente: paciente(c), signos: signos(c), firmas: firmas(c), qr: q, banda: bandaSuelta(c) };
}

/** Los Datos que puede llevar el diseño (además de las piezas). */
export function datosCert(c: PdfCert): Record<string, string> {
  const p = c.paciente, m = c.medico;
  return {
    'paciente.nombre': `${p.nombre} ${p.apellido}`.trim(), 'paciente.cedula': p.cedula ? cedulaRD(p.cedula) : p.pasaporte ?? '', 'paciente.edad': p.edad ? `${p.edad}` : '',
    'paciente.sexo': etq(p.sexo === 'F' ? 'femenino' : 'masculino', c.idioma), 'paciente.nacimiento': p.fecha_nacimiento ? dmy(p.fecha_nacimiento) : '',
    'medico.nombre': `${m.sexo === 'F' ? 'Dra.' : 'Dr.'} ${m.nombre} ${m.apellido}`.trim(), 'medico.especialidad': m.especialidad, 'medico.exequatur': m.exequatur,
    'documento.numero': c.numero, 'documento.fecha': dmyHm(c.fecha_emision), 'documento.fecha_inicio': c.fecha_inicio ? dmy(c.fecha_inicio) : '',
    'documento.fecha_fin': c.fecha_fin ? dmy(c.fecha_fin) : '', 'documento.diagnostico': c.diagnostico ?? '', 'documento.reposo_dias': c.reposo_dias ? `${c.reposo_dias}` : '',
    'clinica.nombre': c.centro.nombre, 'clinica.rnc': c.centro.rnc, 'clinica.direccion': c.centro.direccion, 'clinica.telefono': c.centro.telefono,
  };
}

export function opcionesCert(c: PdfCert, vacio: OpcionesDibujo['vacio'] = 'blanco'): OpcionesDibujo {
  const img = (r: string | null | undefined) => urlArchivo(r) ?? undefined;
  return {
    datos: datosCert(c), vacio, titulo: `${etq('titulo_doc', c.idioma)} ${c.numero}`, piezas: piezasCert(c), css: CSS_CERT, aviso: alerta(c),
    imagenes: { logo: img(c.centro.logo), firma: c.cfg.firma ? img(c.medico.firma) : undefined, sello: c.cfg.sello_medico ? img(c.medico.sello) : undefined },
  };
}

/** El certificado con su diseño (o el de por defecto), repartido en las hojas que hagan falta. */
export const dibujarCert = (c: PdfCert, diseno?: PlantillaDoc | null): Promise<Paginado> => paginarDocumento(diseno ?? c.diseno ?? disenoBase(), opcionesCert(c));
