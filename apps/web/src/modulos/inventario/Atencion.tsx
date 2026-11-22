import { useEffect, useRef } from 'react';
import type { AlertaInv, ArticuloInv } from '@ecovita/shared';
import { Boton, Icono, nf, useScrollHint } from '@/kit';
import { cant, vence } from './util';

/**
 * Requiere atención (ivSecAlertas): agotados, bajo mínimo, vencidos y por vencer. «Reponer» abre una entrada con lo sugerido
 * (hasta el máximo) y «Lista de compras» imprime la reposición. Se oculta si no hay nada.
 */
interface Props { alertas: AlertaInv[]; mover: boolean; reponer: (a: ArticuloInv) => void; salida: (a: ArticuloInv) => void; ver: (id: number) => void; compras: () => void; /** Orden de compra con lo agotado y bajo mínimo (inventario-3). */ orden?: (as: ArticuloInv[]) => void }
const TIPO: Record<string, [string, string, string]> = {
  agotado: ['Agotado', 'danger', 'package-x'], critico: ['Bajo mínimo', 'warn', 'triangle-alert'], vencido: ['Vencido', 'danger', 'calendar-x'], vence: ['Por vencer', 'warn', 'calendar-clock'],
};

export function Atencion({ alertas, mover, reponer, salida, ver, compras, orden }: Props) {
  const host = useRef<HTMLDivElement>(null), fila = useRef<HTMLDivElement>(null), pista = useScrollHint(fila, host);
  useEffect(() => { pista.current?.actualizar(); }, [alertas.length, pista]);
  if (!alertas.length) return null;
  return (
    <section className="ck-sec iv-atencion" aria-labelledby="ivAtT">
      <div className="ck-sec__head"><span className="ck-sec__ico iv-ico-warn"><Icono n="bell-ring" /></span><h2 id="ivAtT">Requiere atención</h2><span className="iv-count">{nf(alertas.length)}</span>
        <span className="iv-sec-btns"><Boton variante="ghost" tamano="sm" icono="shopping-cart" onClick={compras}>Lista de compras</Boton>
          {orden && alertas.some((a) => a.tipo === 'agotado' || a.tipo === 'critico') && <Boton variante="soft" tamano="sm" icono="clipboard-list"
            onClick={() => orden(alertas.filter((a) => a.tipo === 'agotado' || a.tipo === 'critico'))}>Orden de compra</Boton>}</span></div>
      <div className="iv-alertas-wrap" ref={host}><div className="iv-alertas" ref={fila} role="list">
        {alertas.map((a, i) => {
          const [t, tono, ico] = TIPO[a.tipo] ?? TIPO.critico!, v = vence(a.dias_vence), esVence = a.tipo === 'vencido' || a.tipo === 'vence';
          return (
            <article key={`${a.tipo}-${a.id}`} role="listitem" className={`iv-alerta is-${tono}`} style={{ ['--i' as string]: i, ['--k' as string]: a.cat_color }}>
              <button type="button" className="iv-alerta__top" onClick={() => ver(a.id)} title="Ver kardex">
                <span className="iv-alerta__ico"><Icono n={a.cat_ico} /></span>
                <span className="iv-alerta__t"><b>{a.nombre}</b><small><span className="ck-code">{a.codigo}</span>{a.lote && esVence ? ` · Lote ${a.lote}` : ''}</small></span>
              </button>
              <div className="iv-alerta__estado"><span className={`ck-tag ck-tag--${tono}`}><Icono n={ico} /> {t}</span>
                <span className="iv-alerta__dato">{esVence && v ? v.t : <>Hay <b>{cant(a.stock_actual)}</b> de mín. {cant(a.stock_minimo)} {a.unidad}</>}</span></div>
              {mover && (esVence
                ? <Boton variante="soft" tamano="sm" icono="package-minus" onClick={() => salida(a)}>Dar de baja</Boton>
                : <Boton variante="soft" tamano="sm" icono="package-plus" onClick={() => reponer(a)}>Reponer {a.sugerido > 0 ? cant(a.sugerido) : ''}</Boton>)}
            </article>
          );
        })}
      </div></div>
    </section>
  );
}
