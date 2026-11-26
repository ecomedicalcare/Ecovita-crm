import { useState } from 'react';
import { Boton, Modal } from '@/kit';
import { fmt } from './Cifras';
import type { ItemPos } from './api';

/** Cambiar la cantidad o el precio de un servicio (mantener pulsada su tarjeta o tocar su línea del recibo). */
export function ModalLinea({ item, cantidad, precio, enRecibo, onGuardar, onQuitar, onCerrar }: {
  item: ItemPos; cantidad: number; precio: number; enRecibo: boolean;
  onGuardar: (cantidad: number, precio: number) => void; onQuitar: () => void; onCerrar: () => void;
}) {
  const [c, setC] = useState(String(cantidad)), [p, setP] = useState(precio.toFixed(2));
  const nc = Math.round(Number(c) * 100) / 100, np = Math.round(Number(p) * 100) / 100, mal = !(nc > 0) || !(np >= 0) || p === '';
  const guardar = (e?: React.FormEvent) => { e?.preventDefault(); if (!mal) onGuardar(nc, np); };
  return (
    <Modal abierto onCerrar={onCerrar} titulo={item.nombre} subtitulo={`Precio del catálogo: RD$ ${fmt(item.precio)}${item.itbis ? ` + ITBIS ${item.itbis}%` : ' · exento'}`} icono="pencil" tamano="sm" onSubmit={guardar}
      pie={<>{enRecibo && <Boton variante="ghost" icono="trash-2" className="pos-quitar" onClick={onQuitar}>Quitar</Boton>}
        <Boton variante="ghost" onClick={onCerrar}>Cancelar</Boton>
        <Boton variante="primary" icono="check" disabled={mal} onClick={() => guardar()}>{enRecibo ? 'Aplicar' : 'Agregar'}</Boton></>}>
      <div className="ck-apilado">
        <div className="ck-field"><span className="ck-lbl" id="pos-cant">Cantidad</span>
          <div className="pos-pasos" role="group" aria-labelledby="pos-cant">
            {[1, 2, 3, 5, 10].map((n) => <button key={n} type="button" className={`pos-paso${nc === n ? ' is-on' : ''}`} aria-pressed={nc === n} onClick={() => setC(String(n))}>{n}</button>)}
            <input className="ck-input pos-num" type="number" min="0.01" step="any" inputMode="decimal" value={c} aria-label="Otra cantidad" onChange={(e) => setC(e.target.value)} />
          </div>
        </div>
        <label className="ck-field"><span className="ck-lbl">Precio unitario (RD$)</span>
          <input className="ck-input pos-num" type="number" min="0" step="0.01" inputMode="decimal" value={p} onChange={(e) => setP(e.target.value)} /></label>
        {np !== item.precio && p !== '' && <p className="ck-hint">Precio cambiado para esta venta (el catálogo no cambia).</p>}
      </div>
    </Modal>
  );
}
