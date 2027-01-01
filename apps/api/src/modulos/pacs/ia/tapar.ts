import type { Pedido, Respuesta } from './proveedor';

/**
 * Nivel 4 de la auditoría de seguridad (1-ene-2027): lo que el médico escribió puede traer el nombre, el documento, un teléfono
 * o una fecha. Antes de ir al proveedor cada uno se cambia por una marca ([paciente 1], [fecha 1]…) y en la respuesta vuelve a
 * su sitio, así el informe no pierde nada. El nombre solo se tapa con mayúscula: «Clara» sí, «imagen clara» no.
 */
export interface Identidad { nombres: string[]; documentos: string[] }
const PARTICULAS = new Set(['del', 'las', 'los', 'san', 'santa', 'von', 'van']);
const ESC = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const NOTA = '\n\nLas marcas como [paciente 1], [documento 1], [teléfono 1] o [fecha 1] son datos ocultos: si las usas, cópialas tal cual.';

export function tapador({ nombres, documentos }: Identidad) {
  const marca = new Map<string, string>(), real = new Map<string, string>(), cuenta: Record<string, number> = {};
  const poner = (tipo: string) => (que: string) => {
    if (!marca.has(que)) { const m = `[${tipo} ${(cuenta[tipo] = (cuenta[tipo] ?? 0) + 1)}]`; marca.set(que, m); real.set(m, que); }
    return marca.get(que)!;
  };
  const palabras = [...new Set(nombres.flatMap((n) => n.split(/[^\p{L}\p{M}]+/u)).filter((p) => p.length >= 3 && !PARTICULAS.has(p.toLowerCase())))]
    .sort((a, b) => b.length - a.length)
    .map((p) => { const min = p.toLocaleLowerCase('es'); return [min[0]!.toLocaleUpperCase('es') + min.slice(1), min.toLocaleUpperCase('es')].map(ESC).join('|'); });
  const docs = documentos.map((d) => d.trim()).filter((d) => /^[\w.\- ]{5,}$/.test(d)).map(ESC);
  const reglas: [RegExp, string][] = [
    ...(docs.length ? [[new RegExp(docs.join('|'), 'gi'), 'documento'] as [RegExp, string]] : []),
    [/\b\d{3}-?\d{7}-?\d\b/g, 'documento'],
    [/(?:\+?1[\s-]?)?\(?\b8[024]9\)?[\s-]?\d{3}[\s-]?\d{4}\b/g, 'teléfono'],
    [/\b\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\b|\b\d{4}-\d{2}-\d{2}\b/g, 'fecha'],
    ...(palabras.length ? [[new RegExp(`(?<![\\p{L}\\p{M}])(?:${palabras.join('|')})(?![\\p{L}\\p{M}])`, 'gu'), 'paciente'] as [RegExp, string]] : []),
  ];
  return {
    tapar: (t: string) => reglas.reduce((x, [re, tipo]) => x.replace(re, poner(tipo)), t),
    devolver: (t: string) => t.replace(/\[(?:paciente|documento|teléfono|fecha) \d+\]/g, (m) => real.get(m) ?? m),
    hay: () => real.size > 0,
  };
}

/** Manda el pedido tapado y devuelve la respuesta con los datos en su sitio. */
export async function pedirTapado(quien: Identidad, x: Pedido, mandar: (x: Pedido) => Promise<Respuesta>): Promise<Respuesta> {
  const t = tapador(quien), turnos = x.turnos.map((v) => ({ ...v, texto: t.tapar(v.texto) })), system = t.tapar(x.system);
  const r = await mandar({ ...x, turnos, system: t.hay() ? system + NOTA : system });
  return { ...r, texto: t.devolver(r.texto) };
}
