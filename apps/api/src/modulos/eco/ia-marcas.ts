import { FORMAS_IMAGEN, type DocumentoEco, type FormaImagen } from '@ecovita/shared';

/** eco-7b · Lee las marcas que pone la IA (documento, imagen, tema, Ecognia) y deja el texto limpio. Sirve igual con cualquier proveedor. */
export interface Marcas { texto: string; tema?: string; ecognia?: boolean; /** eco-18 · Los pasos, en JSON. */ plan?: string; documento?: DocumentoEco; imagen?: { descripcion: string; forma: FormaImagen } }

const atributo = (a: string, n: string) => new RegExp(`${n}\\s*=\\s*["“”']([^"“”']*)`, 'i').exec(a)?.[1]?.trim() ?? '';

export function leerMarcas(crudo: string): Marcas {
  const r: Marcas = { texto: '' };
  let s = crudo.replace(/\r\n?/g, '\n');
  // Si el documento se cortó por largo no trae cierre: se conserva lo que llegó y se avisa
  s = s.replace(/<documento([^>]*)>([\s\S]*?)(<\/documento>|$)/i, (_, a: string, c: string, fin: string) => {
    const contenido = c.trim().replace(/^```\w*\n|\n```$/g, '');
    if (contenido) r.documento = { titulo: (atributo(a, 'titulo') || /^#\s+(.+)$/m.exec(contenido)?.[1] || 'Documento').slice(0, 120), contenido };
    return fin ? '' : '\n\nEl documento quedó cortado por su largo. Pídeme que siga, o que lo haga más corto.';
  });
  s = s.replace(/<imagen([^>]*)>([\s\S]*?)(?:<\/imagen>|$)/i, (_, a: string, c: string) => {
    const f = atributo(a, 'forma') as FormaImagen, descripcion = c.trim().slice(0, 4000);
    if (descripcion.length > 2) r.imagen = { descripcion, forma: FORMAS_IMAGEN.includes(f) ? f : 'cuadrada' };
    return '';
  });
  s = s.replace(/<tema>\s*([\w.]+)\s*(?:<\/tema>|$)/i, (_, t: string) => { r.tema = t; return ''; });
  s = s.replace(/<ecognia>\s*((?:```\w*\s*)?\[[\s\S]*?\](?:\s*```)?)\s*(?:<\/ecognia>|$)/i, (_, p: string) => { r.ecognia = true; r.plan = p.trim(); return ''; });
  s = s.replace(/<ecognia\s*\/?>(?:\s*<\/ecognia>)?/gi, () => { r.ecognia = true; return ''; });
  r.texto = s.replace(/<\/?(?:documento|imagen|tema|ecognia)[^>]*>/gi, '').replace(/\n{3,}/g, '\n\n').trim();
  return r;
}
