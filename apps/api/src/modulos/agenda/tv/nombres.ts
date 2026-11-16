import type { ModoNombreTv } from '@ecovita/shared';

/**
 * Cómo se ven y se dicen los nombres en la pantalla de la sala (tvNombre / tvMedico / tvMedicoVoz de agenda-tv.php).
 * Las partículas (de, del, la, san…) se unen a la palabra siguiente: «De La Cruz» cuenta como UN apellido.
 */
const PARTICULAS = new Set(['de', 'del', 'la', 'las', 'los', 'el', 'y', 'da', 'di', 'van', 'von', 'san', 'santa']);

export function palabras(s: string): string[] {
  const w = s.trim().split(/\s+/).filter(Boolean);
  const t: string[] = [];
  let pre = '';
  w.forEach((x, i) => {
    if (PARTICULAS.has(x.toLocaleLowerCase('es')) && i < w.length - 1) { pre += `${x} `; return; }
    t.push(pre + x); pre = '';
  });
  return t;
}

/** Nombre y apellido por separado: los campos de la cita o, si faltan, partiendo el nombre completo (misma regla que la Agenda). */
export function separar(completo: string, nom?: unknown, ape?: unknown): [string, string] {
  const n = String(nom ?? '').trim(), a = String(ape ?? '').trim();
  if (n && a) return [n, a];
  const p = palabras(completo);
  if (p.length === 0) return ['', ''];
  if (p.length === 1) return [p[0]!, ''];
  if (p.length === 2) return [p[0]!, p[1]!];
  if (p.length === 3) return [p[0]!, `${p[1]} ${p[2]}`];
  return [`${p[0]} ${p[1]}`, p.slice(2).join(' ')];
}

export const tituloCaso = (s: string) => s.toLocaleLowerCase('es').replace(/(^|[\s'-])\p{L}/gu, (m) => m.toLocaleUpperCase('es'));
const primera = (s: string) => palabras(s)[0] ?? '';

export function nombreTv(c: Record<string, unknown>, modo: ModoNombreTv): string {
  const [nom, ape] = separar(String(c.nombre ?? ''), c.paciente_nombre, c.paciente_apellido);
  if (modo === 'iniciales') {
    const a = primera(nom).slice(0, 1).toLocaleUpperCase('es'), b = primera(ape).slice(0, 1).toLocaleUpperCase('es');
    return a ? `${a}.${b ? ` ${b}.` : ''}` : '—';
  }
  const t = (modo === 'completo' ? `${nom} ${ape}` : `${primera(nom)} ${primera(ape)}`).trim();
  return t ? tituloCaso(t) : '—';
}

/** «Dra. Yaskaira Pierre» en pantalla y «la doctora Yaskaira Pierre» en voz («Dra.» se leía letra por letra). */
export function medicoTv(nom: unknown, ape: unknown, sexo: unknown, voz = false): string {
  if (!nom) return '';
  const quien = `${tituloCaso(primera(String(nom)))} ${tituloCaso(primera(String(ape ?? '')))}`.trim();
  if (voz) return `${sexo === 'F' ? 'la doctora' : 'el doctor'} ${quien}`;
  return `${sexo === 'F' ? 'Dra.' : 'Dr.'} ${quien}`;
}
