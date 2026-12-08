import { Link } from 'react-router-dom';
import type { CobroFila } from '@ecovita/shared';
import { Icono } from '@/kit';

/**
 * fin-13g · La etiqueta «Cobro» de un registro clínico (listas de PACS, Evaluaciones y Certificados, y la ficha del
 * paciente): pagado, a crédito, cubierto por la ARS, cortesía, debe (con su saldo) o por facturar; con la factura, lleva a
 * ella. Sin orden o con fin-13 apagado no se muestra nada.
 */
const TXT: Record<string, [string, 'ok' | 'info' | 'warn' | 'danger', string]> = {
  pagado: ['Pagado', 'ok', 'circle-check'], credito: ['A crédito', 'info', 'hand-coins'], cubierto_ars: ['Cubierto ARS', 'info', 'shield-check'],
  cortesia: ['Cortesía', 'info', 'gift'], pendiente: ['Debe', 'warn', 'hourglass'], por_facturar: ['Por facturar', 'danger', 'file-clock'], anulado: ['Anulado', 'danger', 'ban'],
};
const rd = (n: number) => `RD$ ${n.toLocaleString('es-DO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export function ChipCobro({ c }: { c?: CobroFila | null }) {
  if (!c) return null;
  const [t, tono, ico] = TXT[c.estado] ?? [c.estado, 'info', 'receipt'];
  const texto = c.estado === 'pendiente' ? `${t} ${rd(c.saldo)}` : t;
  const titulo = `Cobro: ${texto}${c.factura ? ` · factura ${c.factura}` : ''}${c.entregar ? '' : ' · la entrega al paciente está retenida'}`;
  const cuerpo = <><Icono n={ico} /> {texto}</>;
  return c.factura_id
    ? <Link className={`ck-tag ck-tag--${tono}`} to={`/ventas/${c.factura_id}`} title={titulo} aria-label={titulo} onClick={(e) => e.stopPropagation()}>{cuerpo}</Link>
    : <span className={`ck-tag ck-tag--${tono}`} title={titulo}>{cuerpo}</span>;
}
