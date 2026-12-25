import { Link } from 'react-router-dom';
import type { CobroFila } from '@ecovita/shared';
import { Insignia } from '@/components/ecognia/Insignias';
import type { Tono } from '@/components/ecognia/tonos';

/**
 * fin-13g · La etiqueta «Cobro» de un registro clínico (listas de PACS, Evaluaciones y Certificados, y la ficha del
 * paciente): pagado, a crédito, cubierto por la ARS, cortesía, debe (con su saldo) o por facturar; con la factura, lleva a
 * ella. Sin orden o con fin-13 apagado no se muestra nada.
 */
const TXT: Record<string, [string, Tono, string]> = {
  pagado: ['Pagado', 'ok', 'circle-check'], credito: ['A crédito', 'info', 'hand-coins'], cubierto_ars: ['Cubierto ARS', 'info', 'shield-check'],
  cortesia: ['Cortesía', 'info', 'gift'], pendiente: ['Debe', 'aviso', 'hourglass'], por_facturar: ['Por facturar', 'peligro', 'file-clock'], anulado: ['Anulado', 'peligro', 'ban'],
};
const rd = (n: number) => `RD$ ${n.toLocaleString('es-DO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export function ChipCobro({ c }: { c?: CobroFila | null }) {
  if (!c) return null;
  const [t, tono, ico] = TXT[c.estado] ?? [c.estado, 'info', 'receipt'];
  const texto = c.estado === 'pendiente' ? `${t} ${rd(c.saldo)}` : t;
  const titulo = `Cobro: ${texto}${c.factura ? ` · factura ${c.factura}` : ''}${c.entregar ? '' : ' · la entrega al paciente está retenida'}`;
  // Solo clases que ya usa el resto del CRM: la etiqueta vive también en PACS, Evaluaciones, Certificados y Pacientes
  const cuerpo = <Insignia tono={tono} icono={ico}>{texto}</Insignia>;
  return c.factura_id
    ? <Link className="inline-flex max-w-full rounded-full no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring" to={`/ventas/${c.factura_id}`} title={titulo} aria-label={titulo} onClick={(e) => e.stopPropagation()}>{cuerpo}</Link>
    : <span className="inline-flex max-w-full" title={titulo}>{cuerpo}</span>;
}
