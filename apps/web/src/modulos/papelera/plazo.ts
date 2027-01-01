import type { FilaPapeleraGeneral } from '@ecovita/shared';
import type { Tono } from '@/components/ecognia/tonos';

type Plazo = Pick<FilaPapeleraGeneral, 'dias_restantes' | 'proteccion'>;

/** Al vencer se archiva en vez de borrarse: el expediente (P2) y lo que todavía no cumple sus años de conservación. */
export function seConserva({ proteccion: p }: Pick<Plazo, 'proteccion'>, ahora = Date.now()): boolean {
  if (p.clase === 'ninguna') return false;
  return p.clase === 'expediente' || !p.destruible_desde || Date.parse(p.destruible_desde) > ahora;
}

/** Cómo se lee el plazo de cada fila (plan §3 y §5): gris con tiempo, ámbar la última semana, rojo el último día. */
export function plazo(f: Plazo, ahora = Date.now()): { texto: string; tono: Tono; icono: string } {
  const d = f.dias_restantes, guarda = seConserva(f, ahora);
  const tono: Tono = d <= 1 ? 'peligro' : d <= 7 ? 'aviso' : 'neutro';
  const texto = d <= 0 ? 'Plazo vencido' : d === 1 ? (guarda ? 'Se archiva en 1 día' : 'Último día') : guarda ? `Se archiva en ${d} días` : `${d} días`;
  return { texto, tono, icono: guarda ? 'archive' : 'hourglass' };
}
