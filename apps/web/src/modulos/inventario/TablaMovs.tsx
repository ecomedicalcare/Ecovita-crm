import type { ReactNode } from 'react';
import type { MovInv, OpcionesInv, PaginaMovInv } from '@ecovita/shared';
import { BotonIcono, Celda, CeldaAcciones, CeldaPrincipal, Codigo, Fila, Icono, Tabla, abrirMenu } from '@/kit';
import { CajaIcono } from '@/components/ecognia/Insignias';
import { Vacio } from '@/components/ecognia/Vacio';
import type { Tono } from '@/components/ecognia/tonos';
import { cn } from '@/lib/utils';
import { MAS, MENOS, REVERSO, SUB, UNI } from './clases';
import { cant, hora, rd } from './util';

/**
 * Bitácora de movimientos: comprobante y motivo, artículo, cantidad con signo, destino u origen, saldo, valor y acciones.
 * Cada comprobante tiene su PDF; los movimientos se pueden revertir (con motivo).
 */
interface Props { d: PaginaMovInv; op: OpcionesInv; filtrado: boolean; limpiar: () => void; ver: (id: number) => void; comprobante: (numero: string) => void; revertir: (m: MovInv) => void; paginacion: ReactNode }
const COLS = 'minmax(11rem, 1.2fr) minmax(12rem, 1.6fr) 6.5rem minmax(9rem, 1.1fr) 4.5rem minmax(7rem, .9fr) 5.5rem';
/** Color de la franja de la fila (dato del tipo de movimiento) y tono de su ícono. */
const TIPO: Record<'trf' | 'aju' | 'ent' | 'sal', [string, Tono, string]> = {
  trf: ['#2563eb', 'info', 'arrow-right-left'], aju: ['#7c3aed', 'neutro', 'scale'], ent: ['#059669', 'ok', 'package-plus'], sal: ['#ea580c', 'aviso', 'package-minus'],
};

export function TablaMovs({ d, op, filtrado, limpiar, ver, comprobante, revertir, paginacion }: Props) {
  if (!d.items.length) return filtrado
    ? <Vacio caso="sinResultados" titulo="Ningún movimiento coincide" detalle="Cambia la búsqueda, el tipo o las fechas." onLimpiar={limpiar} />
    : <Vacio icono="arrow-left-right" titulo="Aún no hay movimientos" detalle="Las entradas, salidas y ajustes aparecerán aquí con su comprobante." />;
  return (
    <Tabla etiqueta="Movimientos" cols={COLS} paginacion={paginacion}
      cabeceras={['Comprobante', 'Artículo', { texto: 'Cantidad', num: true }, 'Destino / origen', { texto: 'Saldo', num: true }, { texto: 'Valor', num: true }]}>
      {d.items.map((m) => {
        const ent = m.tipo === 'entrada', trf = m.subtipo === 'transferencia', aju = m.grupo.startsWith('AJU-') || m.subtipo === 'ajuste' || m.subtipo === 'conteo';
        const [color, tono, ico] = TIPO[trf ? 'trf' : aju ? 'aju' : ent ? 'ent' : 'sal'];
        const puedeRev = op.perm.mover && !m.revertido && !m.revierte_id && !trf;
        const menu = (b: HTMLElement) => abrirMenu(b, [
          !!m.grupo && { ico: 'file-text', txt: `Comprobante ${m.grupo}`, fn: () => comprobante(m.grupo) },
          { ico: 'history', txt: 'Kardex del artículo', fn: () => ver(m.articulo_id) },
          puedeRev && '-', puedeRev && { ico: 'undo-2', txt: 'Revertir movimiento…', danger: true, fn: () => revertir(m) },
        ]);
        return (
          <Fila key={m.id} color={color} onAbrir={() => ver(m.articulo_id)} clase={cn(m.revertido && 'opacity-70')}>
            <CeldaPrincipal inicio={<CajaIcono icono={ico} tono={tono} tamano="lg" />} nombre={m.grupo || `#${m.id}`} onAbrir={() => ver(m.articulo_id)}
              detalle={<>{m.subtipo_l}{m.referencia ? ` · ${m.referencia}` : ''}<span className="block">{hora(m.creado_en)}</span></>} />
            <Celda etiqueta="Artículo"><b>{m.nombre}</b><small className={SUB}><Codigo>{m.codigo}</Codigo>{m.lote ? ` · Lote ${m.lote}` : ''}</small></Celda>
            <Celda etiqueta="Cantidad" num><b className={trf ? '' : ent ? MAS : MENOS}>{trf ? '' : ent ? '+' : '−'}{cant(m.cantidad)} <small className={UNI}>{m.unidad}</small></b>
              {m.revertido && <small className={REVERSO}><Icono n="undo-2" /> Revertido</small>}{m.revierte_id && <small className={REVERSO}><Icono n="undo-2" /> Reverso</small>}</Celda>
            <Celda etiqueta="Destino / origen"><span>{trf ? `${m.almacen} → ${m.almacen_destino}` : ent ? m.almacen || 'Almacén' : m.area || '—'}</span>
              <small className={SUB}>{[!ent && !trf && m.almacen && `Desde ${m.almacen}`, m.receptor && `Recibe: ${m.receptor}`, m.responsable && `Por: ${m.responsable}`].filter(Boolean).join(' · ')}</small></Celda>
            <Celda etiqueta="Saldo" num><b>{m.saldo == null ? '—' : cant(m.saldo)}</b></Celda>
            <Celda etiqueta="Valor" num><b>{rd(m.valor)}</b><small className={SUB}>{rd(m.costo)} c/u</small></Celda>
            <CeldaAcciones>
              {m.grupo && <BotonIcono icono="file-text" etiqueta={`Comprobante ${m.grupo} en PDF`} onClick={() => comprobante(m.grupo)} />}
              <BotonIcono icono="ellipsis-vertical" etiqueta="Más acciones" onClick={(ev) => menu(ev.currentTarget)} />
            </CeldaAcciones>
          </Fila>
        );
      })}
    </Tabla>
  );
}
