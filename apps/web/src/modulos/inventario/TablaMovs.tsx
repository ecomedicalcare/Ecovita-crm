import type { MovInv, OpcionesInv, PaginaMovInv } from '@ecovita/shared';
import { Boton, BotonIcono, Icono, abrirMenu } from '@/kit';
import { cant, hora, rd } from './util';

/**
 * Bitácora de movimientos (vista Movimientos de inventario.js): fecha, comprobante y motivo, artículo, cantidad con signo,
 * destino u origen, saldo, valor y responsable. Cada comprobante tiene su PDF; los movimientos se pueden revertir (con motivo).
 */
interface Props { d: PaginaMovInv; op: OpcionesInv; filtrado: boolean; limpiar: () => void; ver: (id: number) => void; comprobante: (numero: string) => void; revertir: (m: MovInv) => void }

export function TablaMovs({ d, op, filtrado, limpiar, ver, comprobante, revertir }: Props) {
  if (!d.items.length) return (
    <div className="ck-empty"><div className="ck-empty__ico"><Icono n="arrow-left-right" /></div>
      <div className="ck-empty__t">{filtrado ? 'Ningún movimiento coincide' : 'Aún no hay movimientos'}</div>
      <div className="ck-empty__s">{filtrado ? 'Cambia la búsqueda, el tipo o las fechas.' : 'Las entradas, salidas y ajustes aparecerán aquí con su comprobante.'}</div>
      {filtrado && <Boton variante="ghost" tamano="sm" icono="filter-x" onClick={limpiar}>Quitar filtros</Boton>}
    </div>);
  return (
    <div className="ck-filas-cont"><div className="ck-filas is-sinchk iv-filas iv-filas--mov" role="table" aria-label="Movimientos">
      <div className="ck-fila is-cab" role="row">
        <span role="columnheader">Comprobante</span><span role="columnheader">Artículo</span><span role="columnheader">Cantidad</span><span role="columnheader">Destino / origen</span>
        <span role="columnheader">Saldo</span><span role="columnheader">Valor</span><span role="columnheader" className="ck-fila__acts">Acciones</span>
      </div>
      {d.items.map((m, i) => {
        const ent = m.tipo === 'entrada', trf = m.subtipo === 'transferencia', aju = m.grupo.startsWith('AJU-') || m.subtipo === 'ajuste' || m.subtipo === 'conteo', k = trf ? '#2563eb' : aju ? '#7c3aed' : ent ? '#059669' : '#ea580c';
        const puedeRev = op.perm.mover && !m.revertido && !m.revierte_id && !trf;
        const menu = (b: HTMLElement) => abrirMenu(b, [
          !!m.grupo && { ico: 'file-text', txt: `Comprobante ${m.grupo}`, fn: () => comprobante(m.grupo) },
          { ico: 'history', txt: 'Kardex del artículo', fn: () => ver(m.articulo_id) },
          puedeRev && '-', puedeRev && { ico: 'undo-2', txt: 'Revertir movimiento…', danger: true, fn: () => revertir(m) },
        ]);
        return (
          <div key={m.id} role="row" className={`ck-fila is-click iv-fila${m.revertido ? ' is-off' : ''}`} style={{ ['--i' as string]: Math.min(i, 12), ['--k' as string]: k }}
            title="Clic para ver el kardex del artículo" onClick={(ev) => { if (!(ev.target as HTMLElement).closest('a, button')) ver(m.articulo_id); }}>
            <div className="ck-fila__main ck-rec">
              <span className="ck-rec__ico" style={{ ['--k' as string]: k }}><Icono n={trf ? 'arrow-right-left' : aju ? 'scale' : ent ? 'package-plus' : 'package-minus'} /></span>
              <div className="ck-rec__t"><b className="ck-rec__name">{m.grupo || `#${m.id}`}</b><span className="ck-rec__sub">{m.subtipo_l}{m.referencia ? ` · ${m.referencia}` : ''}</span>
                <span className="ck-rec__sub">{hora(m.creado_en)}</span></div>
            </div>
            <div className="ck-fila__t"><span className="ck-fila__lbl">Artículo</span><b>{m.nombre}</b><small><span className="ck-code">{m.codigo}</span>{m.lote ? ` · Lote ${m.lote}` : ''}</small></div>
            <div className="ck-fila__t"><span className="ck-fila__lbl">Cantidad</span><b className={`iv-cant ${trf ? '' : ent ? 'is-mas' : 'is-menos'}`}>{trf ? '' : ent ? '+' : '−'}{cant(m.cantidad)} <small className="iv-uni">{m.unidad}</small></b>
              {m.revertido && <small className="iv-rev"><Icono n="undo-2" /> Revertido</small>}{m.revierte_id && <small className="iv-rev"><Icono n="undo-2" /> Reverso</small>}</div>
            <div className="ck-fila__t"><span className="ck-fila__lbl">Destino / origen</span><span>{trf ? `${m.almacen} → ${m.almacen_destino}` : ent ? m.almacen || 'Almacén' : m.area || '—'}</span><small>{[!ent && !trf && m.almacen && `Desde ${m.almacen}`, m.receptor && `Recibe: ${m.receptor}`, m.responsable && `Por: ${m.responsable}`].filter(Boolean).join(' · ')}</small></div>
            <div className="ck-fila__t"><span className="ck-fila__lbl">Saldo</span><b>{m.saldo == null ? '—' : cant(m.saldo)}</b></div>
            <div className="ck-fila__t"><span className="ck-fila__lbl">Valor</span><b>{rd(m.valor)}</b><small>{rd(m.costo)} c/u</small></div>
            <div className="ck-fila__acts">
              {m.grupo && <BotonIcono icono="file-text" etiqueta="Comprobante PDF" onClick={() => comprobante(m.grupo)} />}
              <BotonIcono icono="ellipsis-vertical" etiqueta="Más acciones" onClick={(ev) => menu(ev.currentTarget)} />
            </div>
          </div>
        );
      })}
    </div></div>
  );
}
