import { COLLAGE_INICIO0, PAGINA_DOC_BASE, cssEstilosPiezas, dibujarDocumento, expandirPiezas, type Bloque, type OpcionesDibujo, type PiezaSistema, type PlantillaDoc } from '@ecovita/shared';

/**
 * doc-4a (Carlos, 19-dic-2026): el informe de PACS y la evaluación médica con el encabezado y el pie del motor de
 * bloques. El motor dibuja las tres zonas con las piezas de siempre; el cuerpo se reparte en hojas con el mismo `paginar`
 * de siempre (títulos que no quedan solos, tablas partidas por filas), y el encabezado y el pie se repiten en cada hoja.
 * Del diseño se usan los márgenes, el tamaño de letra, el interlineado, el fondo y el marco; las piezas conservan su
 * letra y sus colores, como la hoja de siempre.
 */
export type Zonas = { enc: string; cuerpo: string; pie: string; css: string };

/** CSS de los bloques del motor dentro de la hoja de siempre (las reglas del motor van acotadas a sus clases). */
function cssDiseno(pl: PlantillaDoc) {
  const p = pl.pagina, m = p.margenes;
  const marco = p.marco === 'fino' ? `outline:0.3mm solid ${p.colorTitulos};outline-offset:-6mm;` : p.marco === 'doble' ? `outline:0.9mm double ${p.colorTitulos};outline-offset:-6mm;` : '';
  return `body{font-size:${p.tamano}pt;line-height:${p.interlineado}}
.flujo.dz{padding:${m.sup}mm ${m.der}mm ${m.inf}mm ${m.izq}mm}
.hoja--dz{display:flex;flex-direction:column;padding:${m.sup}mm ${m.der}mm 0 ${m.izq}mm;background:${p.fondo ?? '#fff'};${marco}}
.hoja--dz .hoja__enc{flex:none;min-height:${p.altoEncabezado}mm;position:relative;z-index:1}
.hoja--dz .hoja__c{flex:1;height:auto;min-height:0}
.hoja--dz .hoja__pie{position:relative;left:auto;right:auto;bottom:auto;display:flex;flex-direction:column;justify-content:flex-end;gap:0;min-height:${Math.max(m.inf, p.altoPie)}mm;padding:0 0 6mm;border:0;font-size:inherit;color:inherit}
.dz-pie{display:flex;gap:8px;border-top:0.4pt solid #cbd5e1;padding-top:2px;font-size:6.5pt;color:#94a3b8}
.dz-pie>span:nth-child(1){width:38%}.dz-pie>span:nth-child(2){width:36%;text-align:center}.dz-pie>span:nth-child(3){width:26%;text-align:right}
/* solo los párrafos del motor (las piezas de siempre conservan los suyos) */
.hoja__enc>p,.hoja__pie>p,.doc-b>p,.doc-cols>div>p{margin:0 0 0.5em}
.doc-cols{display:grid;gap:4mm;align-items:end}.doc-cols>div>:last-child{margin-bottom:0}
.doc-tabla{width:100%;border-collapse:collapse;margin:0 0 0.5em}.doc-tabla td,.doc-tabla th{border:0.25mm solid #cbd5e1;padding:1.5mm 2mm;vertical-align:top;text-align:left}
.doc-tabla th{background:#f1f5f9;font-weight:700}.doc-tabla p{margin:0}
.doc-linea{border:0;margin:2mm 0;height:0}.doc-linea--raya{border-top:0.3mm solid currentColor}.doc-linea--puntos{border-top:0.4mm dotted currentColor}
.doc-linea--doble{border-top:0.9mm double currentColor}
.doc-img{display:block;max-width:100%;height:auto;margin-bottom:2mm}.doc-img--vacia{border:0.3mm dashed #94a3b8;color:#64748b;font-size:8pt;text-align:center;padding:4mm 0}
.doc-sis--vacia{border:0.3mm dashed #94a3b8;color:#64748b;font-size:8pt;text-align:center;padding:3mm 0;margin:1mm 0}
.doc-falta{color:#b45309;background:#fef3c7;border-radius:1mm;padding:0 0.6mm}@media print{.doc-falta{background:none;color:inherit}}
${cssEstilosPiezas(pl.estilos)}`;
}

/** Las tres zonas en HTML. Las piezas del cuerpo salen sueltas (sin su envoltura) para que `paginar` las reparta. */
export function zonasDiseno(pl: PlantillaDoc, o: OpcionesDibujo): Zonas {
  const plana = expandirPiezas({ ...pl, cuerpo: pl.cuerpo.filter((b) => b.tipo !== 'salto') }, o.piezas);
  const doc = new DOMParser().parseFromString(dibujarDocumento(plana, o).html, 'text/html');
  const cuerpo = [...doc.querySelectorAll('.doc-cuerpo > .doc-b')].map((b) => {
    const unico = b.children.length === 1 ? b.firstElementChild : null;
    if (!unico?.classList.contains('doc-sis') || unico.classList.contains('doc-sis--vacia')) return b.outerHTML;
    // pl-pacs1: la pieza con estilo conserva su caja (cada parte de un texto largo lleva la suya y se reparte igual)
    if (unico.classList.contains('doc-est')) return unico.outerHTML;
    // En la vista previa cada parte suelta dice de qué pieza es, para elegirla tocándola (pl-pacs1)
    if (o.vacio === 'marca') { const p = unico.className.match(/doc-sis--([a-z]+)/)?.[1]; if (p) [...unico.children].forEach((h) => h.setAttribute('data-pieza', p)); }
    return unico.innerHTML;
  }).join('\n');
  return { enc: doc.querySelector('.doc-enc')?.innerHTML ?? '', cuerpo, pie: doc.querySelector('.doc-pie')?.innerHTML ?? '', css: cssDiseno(pl) };
}

/** El pie de siempre (clínica · código y paciente · Página X de Y) como pieza; `paginar` pone la página en `.pg`. */
export const piePieza = (izq: string, centro: string) => `<div class="dz-pie"><span>${izq}</span><span>${centro}</span><span class="pg"></span></div>`;

export const sis = (pieza: PiezaSistema): Bloque => ({ tipo: 'sistema', pieza });
/** La página de siempre: carta, márgenes del mPDF del CRM (11 arriba, 13 a los lados, 17 abajo con el pie). */
export const pagina = (tamano: number, interlineado: number): PlantillaDoc['pagina'] => ({ ...PAGINA_DOC_BASE, papel: 'carta', orientacion: 'vertical',
  margenes: { sup: 11, inf: 17, izq: 13, der: 13 }, altoEncabezado: 0, altoPie: 0, tamano, interlineado, colorTexto: '#1e293b', colorTitulos: '#1e3a8a' });

export const PIEZAS_EVAL: PiezaSistema[] = ['membrete', 'paciente', 'texto', 'firmas', 'pie'];
/** La evaluación de siempre: membrete y ficha en la primera hoja, las secciones, las firmas y el pie en cada hoja. */
export const disenoEval = (): PlantillaDoc => ({ pagina: pagina(9, 1.45), encabezado: [], cuerpo: [sis('membrete'), sis('paciente'), sis('texto'), sis('firmas')], pie: [sis('pie')] });

export const PIEZAS_PACS: PiezaSistema[] = ['membrete', 'titulo', 'estado', 'paciente', 'indicacion', 'texto', 'firmas', 'qr', 'pie'];
/** El informe de siempre: membrete, título, aviso de borrador, ficha, indicación, secciones y firma con sellos y QR al final. */
export const disenoPacs = (): PlantillaDoc => ({
  pagina: pagina(9.5, 1.5), encabezado: [],
  cuerpo: [sis('membrete'), sis('titulo'), sis('estado'), sis('paciente'), sis('indicacion'), sis('texto'), { tipo: 'columnas', anchos: [76, 24], columnas: [[sis('firmas')], [sis('qr')]] }],
  pie: [sis('pie')],
});

/** pl-pacs2: la hoja de imágenes de siempre (membrete, título, ficha, el collage y el pie), con los collages de siempre. */
export const PIEZAS_IMAGENES: PiezaSistema[] = ['imagenes', 'membrete', 'titulo', 'paciente', 'pie'];
/** Carlos (22-dic-2026): la hoja de imágenes de siempre es solo el collage, porque la imagen ya trae sus datos. El
 *  membrete, el título, la ficha y el pie se agregan si se quieren (son piezas de «Insertar bloque»). */
export const disenoImagenes = (): PlantillaDoc => ({
  pagina: { ...pagina(9.5, 1.5), margenes: { sup: 10, inf: 10, izq: 10, der: 10 } }, encabezado: [], cuerpo: [sis('imagenes')], pie: [], collage: { ...COLLAGE_INICIO0 },
});
