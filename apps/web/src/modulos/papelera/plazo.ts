import { destruiblePapelera, type FilaPapeleraGeneral } from '@ecovita/shared';
import { fecha } from '../../kit/formato';
import type { Tono } from '@/components/ecognia/tonos';

type Plazo = Pick<FilaPapeleraGeneral, 'dias_restantes' | 'proteccion'>;

/** No se puede borrar todavía (no cumple sus años de conservación) o no se borra nunca. */
export function seConserva({ proteccion: p }: Pick<Plazo, 'proteccion'>, ahora = Date.now()): boolean {
  return !destruiblePapelera(p, ahora);
}

/** Cómo se lee el plazo de cada fila: lo protegido dice hasta cuándo; lo demás, gris con tiempo, ámbar la última semana y rojo el último día. */
export function plazo(f: Plazo, ahora = Date.now()): { texto: string; tono: Tono; icono: string } {
  if (seConserva(f, ahora)) return { texto: f.proteccion.destruible_desde ? `Protegido hasta ${fecha(f.proteccion.destruible_desde)}` : 'No se borra', tono: 'neutro', icono: 'lock' };
  const d = f.dias_restantes;
  return { texto: d <= 0 ? 'Plazo vencido' : d === 1 ? 'Vence en 1 día' : `Vence en ${d} días`, tono: d <= 1 ? 'peligro' : d <= 7 ? 'aviso' : 'neutro', icono: 'hourglass' };
}
