import type { CobroFila } from '@ecovita/shared';
import { Insignia } from '@/components/ecognia/Insignias';

/**
 * map-2b · el cobro del mapa en una insignia: «En la orden» si vino con el estudio; si se agregó, el estado de su orden
 * «Por facturar» (por facturar, debe, pagado…). Mientras no deje entregar, el informe se firma pero no se entrega.
 */
type Tono = 'ok' | 'aviso' | 'peligro' | 'info';
const TXT: Record<string, [string, Tono]> = {
  por_facturar: ['Mapeo por facturar', 'peligro'], pendiente: ['Mapeo facturado: debe', 'aviso'], pagado: ['Mapeo pagado', 'ok'], credito: ['Mapeo a crédito', 'ok'],
  cubierto_ars: ['Mapeo cubierto por la ARS', 'ok'], cortesia: ['Mapeo de cortesía', 'ok'], anulado: ['Factura del mapeo anulada', 'peligro'],
};
const rd = (n: number) => `RD$ ${n.toLocaleString('es-DO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export function CobroMapa({ cobro, c }: { cobro: 'orden' | 'pendiente'; c?: CobroFila | null }) {
  if (cobro === 'orden') return <Insignia tono="ok" icono="receipt">En la orden</Insignia>;
  if (!c) return <Insignia tono="aviso" icono="receipt">Pendiente de cobro</Insignia>;
  const [t, tono] = TXT[c.estado] ?? ['Pendiente de cobro', 'aviso'];
  return <Insignia tono={tono} icono="receipt">{c.estado === 'pendiente' ? `${t} ${rd(c.saldo)}` : t}{c.factura ? ` · ${c.factura}` : ''}</Insignia>;
}
