import type { OpcionesDibujo, PdfDl, PiezaSistema, PlantillaDoc } from '@ecovita/shared';
import { urlArchivo } from '@/lib/archivos';
import { pagina, piePieza, sis, zonasDiseno } from '../../evaluaciones/pdf/diseno';
import { PIEZAS_DL, marcaDeAgua, piePagina, piezasDl } from './hoja';
import { PAPEL, estilo } from './estilo';

/**
 * doc-4b (Carlos, 19-dic-2026): los documentos médico-legales con el encabezado y el pie del motor de bloques. Las piezas
 * son las de la hoja de siempre; el texto firmado se parte en bloques (párrafos, títulos, cada punto de una lista y las
 * tablas por filas) para que `paginar` lo reparta sin cortar nada, y el encabezado y el pie se repiten en cada hoja.
 * El papel lo manda Configuraciones › Legales; del diseño se usan márgenes, letra, interlineado, fondo y marco.
 */
export const PIEZAS_LEGAL: PiezaSistema[] = [...PIEZAS_DL, 'pie'];
/** La hoja de siempre: todas las piezas en el cuerpo, en su orden, y el pie «clínica · código · Página X de Y». */
export const disenoLegal = (): PlantillaDoc => ({ pagina: pagina(9, 1.45), encabezado: [], cuerpo: PIEZAS_DL.map((p) => sis(p)), pie: [sis('pie')] });

const h = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const TITULO = /^H[1-6]$/;

/** El texto firmado en bloques que `paginar` puede repartir; cada uno conserva el estilo y los márgenes del texto entero. */
export function partirTexto(html: string): string[] {
  const doc = new DOMParser().parseFromString(`<!doctype html><body>${html}</body>`, 'text/html');
  const caja = (x: string, cls = '') => `<div class="doc-pdf-body${cls}">${x}</div>`;
  const out: string[] = [];
  for (const n of [...doc.body.childNodes]) {
    if (n.nodeType === 3) { if (n.textContent?.trim()) out.push(caja(h(n.textContent))); continue; }
    if (n.nodeType !== 1) continue;
    const e = n as Element, lis = [...e.children].filter((x) => x.tagName === 'LI');
    if ((e.tagName === 'UL' || e.tagName === 'OL') && lis.length > 1 && lis.length === e.children.length) {
      // Cada punto en su propia lista: el primero conserva el margen de arriba, el último el de abajo; las listas numeradas siguen
      const ini = Number(e.getAttribute('start')) || 1, est = e.getAttribute('style') ?? '';
      lis.forEach((li, i) => {
        const l = e.cloneNode(false) as Element;
        const m = [i > 0 ? 'margin-top:0' : '', i < lis.length - 1 ? 'margin-bottom:0' : ''].filter(Boolean).join(';');
        l.setAttribute('style', [est, m].filter(Boolean).join(';'));
        if (e.tagName === 'OL') l.setAttribute('start', String(ini + i));
        l.appendChild(li.cloneNode(true));
        out.push(caja(l.outerHTML));
      });
    } else if (e.tagName === 'TABLE' && e.querySelectorAll('tr').length > 1) out.push(caja(e.outerHTML, ' partir'));
    else out.push(caja(e.outerHTML, TITULO.test(e.tagName) || e.classList.contains('doc-num') ? ' dl-tit' : ''));
  }
  return out;
}

/** Los Datos que puede llevar un párrafo del diseño de los médico-legales. */
export function datosLegal(d: PdfDl): Record<string, string> {
  const p = d.paciente, m = d.medico, c = d.clinica;
  return {
    'paciente.nombre': p.nombre, 'paciente.cedula': p.cedula, 'paciente.edad': p.edad != null ? `${p.edad} años` : '',
    'paciente.sexo': ({ M: 'Masculino', F: 'Femenino' } as Record<string, string>)[p.sexo] ?? '',
    'medico.nombre': m?.nombre ? `${m.sexo === 'F' ? 'Dra.' : 'Dr.'} ${m.nombre}` : '', 'medico.especialidad': m?.especialidad ?? '',
    'documento.numero': d.codigo, 'documento.tipo': d.tipo_doc, 'documento.fecha': `${d.fecha.slice(8, 10)}/${d.fecha.slice(5, 7)}/${d.fecha.slice(0, 4)}`,
    'clinica.nombre': c.nombre, 'clinica.rnc': c.rnc, 'clinica.direccion': c.direccion, 'clinica.telefono': c.telefono,
  };
}

export function opcionesLegal(d: PdfDl, vacio: OpcionesDibujo['vacio'] = 'blanco'): OpcionesDibujo {
  const { partes } = piezasDl(d), [izq, centro] = piePagina(d), u = (r: string | null | undefined) => (r ? urlArchivo(r) ?? undefined : undefined);
  const piezas: Record<string, string | string[]> = Object.fromEntries(PIEZAS_DL.map((k) => [k, partes[k].trim()]));
  return { datos: datosLegal(d), vacio, titulo: `${d.tipo_doc} — ${d.paciente.nombre}`,
    piezas: { ...piezas, texto: partirTexto(d.snapshot), pie: piePieza(h(izq), h(centro)) },
    imagenes: { logo: u(d.clinica.logo), firma: u(d.medico?.firma), sello: u(d.clinica.sello.ruta) } };
}

/** Las hojas del papel de Legales, la marca de agua de siempre y la impresión una hoja por página. */
const cssHojas = ([w, h_]: [number, number]) => `
.flujo,.hoja{width:${w}mm}.flujo{margin:0 auto;background:#fff}
.hoja{height:${h_}mm;min-height:0;margin:14px auto;overflow:hidden;position:relative}
.hoja__c{overflow:hidden;position:relative;z-index:1;margin-left:-8mm;padding-left:8mm}/* los números 10., 11.… de una lista caen en el margen, como en la hoja de siempre */
.hoja[data-marca]::before{content:attr(data-marca);position:absolute;left:50%;top:50%;transform:translate(-50%,-50%) rotate(-45deg);font:bold 110pt Arial,sans-serif;color:#0f172a;opacity:.08;white-space:nowrap;z-index:5;pointer-events:none}
@page{size:${w}mm ${h_}mm;margin:0}
@media print{.hoja.hoja--dz{margin:0;box-shadow:none;width:${w}mm!important;height:${h_}mm;overflow:hidden;position:relative;break-after:page}.hoja.hoja--dz:last-of-type{break-after:auto}}`;

/** El documento con su diseño (la ventana imprimible y el archivo); `paginar` lo reparte en hojas. */
export function documentoDlDz(d: PdfDl, diseno: PlantillaDoc, archivo = false, vacio: OpcionesDibujo['vacio'] = 'blanco') {
  const z = zonasDiseno(diseno, opcionesLegal(d, vacio)), marca = marcaDeAgua(d);
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${h(d.tipo_doc)} — ${h(d.paciente.nombre)}</title>
<style>${estilo(d.cfg.color || '#0891b2')}${cssHojas(PAPEL[d.cfg.papel] ?? PAPEL.Letter)}${z.css}</style></head><body>
${archivo ? '' : '<div class="bar"><button type="button" data-accion="imprimir">Imprimir / Guardar PDF</button><button type="button" data-accion="cerrar">Cerrar</button></div>'}
<div class="flujo dz"${marca ? ` data-marca="${marca}"` : ''}><template data-enc>${z.enc}</template><template data-pie>${z.pie}</template>
${z.cuerpo}</div></body></html>`;
}
