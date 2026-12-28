import { MODULOS_MENU_ECOGNIA, SECCIONES_MENU_ECOGNIA, conNombre, type CatalogoEco } from '@ecovita/shared';
import type { Quien } from '../agenda/comun';
import { TEMAS } from './guia';
import { puedeTema } from './responder';
import { nombreEco } from './voz-ajustes';

/**
 * eco-17 (Carlos, 28-dic-2026: «no hay una forma de visualizar todas las preguntas») · Todo lo que esta persona puede preguntar,
 * por módulo y en el orden del menú. Lo que su usuario no puede ver no sale, ni siquiera el título.
 */
const FUERA = /^(modulo|recorrido)\.|^general\.(saludo|gracias|preguntas)$/;
const ORDEN = ['general', ...SECCIONES_MENU_ECOGNIA.flatMap((s) => s.items.flatMap((x) => (typeof x === 'string' ? [x] : [...x.items])))];
const puesto = (m: string) => { const i = ORDEN.indexOf(m); return i < 0 ? ORDEN.length : i; };
const NOMBRE = new Map<string, string>(MODULOS_MENU_ECOGNIA.map((m) => [m.k, m.l]));

export async function preguntas(q: Quien): Promise<CatalogoEco> {
  const nombre = await nombreEco(), grupos = new Map<string, CatalogoEco['grupos'][number]>();
  const suyos = TEMAS.filter((t) => t.frases.length && !FUERA.test(t.id) && puedeTema(q, t)).sort((a, b) => puesto(a.modulo) - puesto(b.modulo));
  for (const t of suyos) {
    const g = grupos.get(t.modulo) ?? { modulo: t.modulo, titulo: t.modulo === 'general' ? 'De todo el sistema' : t.modulo === 'basedatos' ? 'Base de datos' : NOMBRE.get(t.modulo) ?? 'Otros', preguntas: [] };
    g.preguntas.push({ id: t.id, titulo: conNombre(t.titulo, nombre), ejemplos: t.frases.slice(0, 12) });
    grupos.set(t.modulo, g);
  }
  return { grupos: [...grupos.values()], total: suyos.length };
}
