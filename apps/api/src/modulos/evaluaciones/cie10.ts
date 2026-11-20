import { CIE10_EVAL } from '@ecovita/shared';
import { cie10 as buscarHc } from '../historia/buscar';

/**
 * Buscador CIE-10 de la evaluación (evaluacion-2c): los del motor de hallazgos (CIE10_EVAL) más el buscador de Historia
 * clínica (los diagnósticos ya usados en el centro y su catálogo). Sin duplicar códigos; 12 como máximo.
 */
const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();

export async function cie10Eval(q: string) {
  const nq = norm(q);
  if (nq.length < 2) return { rows: [] };
  const propios = Object.entries(CIE10_EVAL).filter(([c, n]) => norm(c).startsWith(nq) || norm(n).includes(nq)).map(([codigo, nombre]) => ({ codigo, nombre }));
  const vistos = new Set(propios.map((x) => x.codigo));
  const hc = (await buscarHc(q, 12)).filter((x) => !x.codigo || !vistos.has(x.codigo)).map((x) => ({ codigo: x.codigo, nombre: x.nombre }));
  return { rows: [...propios, ...hc].slice(0, 12) };
}
