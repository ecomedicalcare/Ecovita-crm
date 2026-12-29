/**
 * Novedades de Ecognia (Carlos, 29-dic-2026: «que cada mejora que se haga se vea ahí registrada y sea notificada»).
 * La fuente es `docs/novedades.md`, escrito en palabras de la clínica; la web lo lee al compilar y este módulo lo
 * convierte en datos. Formato de cada línea (las que siguen con dos espacios continúan la anterior):
 *
 *   ## 29-dic-2026            ← un día de publicación (o «## En camino» para lo que viene)
 *   - Nuevo · Agenda: texto   ← tipo (Nuevo, Mejora o Arreglo) · dónde: qué cambia
 */
export type TipoNovedad = 'nuevo' | 'mejora' | 'arreglo';
export interface ItemNovedad { tipo: TipoNovedad; donde: string; texto: string }
export interface DiaNovedad {
  /** AAAA-MM-DD, para ordenar y comparar con lo que la persona ya vio. */
  fecha: string;
  /** Como se muestra: «29 de diciembre de 2026». */
  titulo: string;
  items: ItemNovedad[];
}
export interface Novedades {
  dias: DiaNovedad[];
  /** Lo que está en camino o falta por mejorar (sección «En camino»). */
  enCamino: ItemNovedad[];
  /** Líneas que no siguen el formato (la prueba de shared exige que no haya ninguna). */
  errores: string[];
}

export const TIPOS_NOVEDAD: Readonly<Record<TipoNovedad, { etiqueta: string; icono: string; tono: 'info' | 'ok' | 'aviso' }>> = {
  nuevo: { etiqueta: 'Nuevo', icono: 'sparkles', tono: 'info' },
  mejora: { etiqueta: 'Mejora', icono: 'trending-up', tono: 'ok' },
  arreglo: { etiqueta: 'Arreglo', icono: 'wrench', tono: 'aviso' },
};

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const MESES_LARGOS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DIA = /^(\d{1,2})-([a-z]{3})-(\d{4})$/;
const LINEA = /^- (Nuevo|Mejora|Arreglo) · ([^:]{1,60}): (.+)$/;

/** «29-dic-2026» → { fecha: '2026-12-29', titulo: '29 de diciembre de 2026' }; null si no es una fecha. */
export function leerFechaNovedad(t: string): { fecha: string; titulo: string } | null {
  const m = DIA.exec(t.trim());
  if (!m) return null;
  const mes = MESES.indexOf(m[2]!), d = Number(m[1]);
  if (mes < 0 || d < 1 || d > 31) return null;
  return { fecha: `${m[3]}-${String(mes + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`, titulo: `${d} de ${MESES_LARGOS[mes]} de ${m[3]}` };
}

export function leerNovedades(md: string): Novedades {
  const r: Novedades = { dias: [], enCamino: [], errores: [] };
  let destino: ItemNovedad[] | null = null;
  let ultimo: ItemNovedad | null = null;
  for (const [i, crudo] of md.split(/\r?\n/).entries()) {
    const linea = crudo.trimEnd();
    if (!linea.trim() || linea.startsWith('# ') || linea.startsWith('>')) { ultimo = null; continue; }
    if (linea.startsWith('## ')) {
      const t = linea.slice(3).trim();
      ultimo = null;
      if (t.toLowerCase() === 'en camino') { destino = r.enCamino; continue; }
      const f = leerFechaNovedad(t);
      if (!f) { r.errores.push(`Línea ${i + 1}: «${t}» no es una fecha como 29-dic-2026 ni «En camino».`); destino = null; continue; }
      const dia: DiaNovedad = { ...f, items: [] };
      r.dias.push(dia);
      destino = dia.items;
      continue;
    }
    if (linea.startsWith('  ') && ultimo) { ultimo.texto += ` ${linea.trim()}`; continue; }
    const m = LINEA.exec(linea);
    if (!m || !destino) { r.errores.push(`Línea ${i + 1}: «${linea.slice(0, 60)}» no sigue el formato «- Nuevo · Dónde: qué cambia».`); ultimo = null; continue; }
    ultimo = { tipo: m[1]!.toLowerCase() as TipoNovedad, donde: m[2]!.trim(), texto: m[3]!.trim() };
    destino.push(ultimo);
  }
  r.dias.sort((a, b) => b.fecha.localeCompare(a.fecha));
  return r;
}

/**
 * Cuántas novedades hay después de `vistas` (AAAA-MM-DD). Quien nunca abrió Novedades ve como nuevo solo el último día,
 * para no recibir de golpe todo el historial.
 */
export function contarNuevas(dias: readonly DiaNovedad[], vistas: string | null): number {
  if (!dias.length) return 0;
  const desde = vistas ?? dias[1]?.fecha ?? '';
  return dias.filter((d) => d.fecha > desde).reduce((n, d) => n + d.items.length, 0);
}
