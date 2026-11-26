import { useState } from 'react';
import { Boton, Contador, Modal } from '@/kit';
import { dinero } from '../ventas/api';

/** Cantidad y precio de un servicio (mantener pulsada su tarjeta o tocar su línea en el recibo). Precio: con «Facturar». */
export function ModalLinea({ titulo, cantidad, precio, nueva, onListo, onCerrar }: {
  titulo: string; cantidad: number; precio: number; nueva: boolean; onListo: (cantidad: number, precio: number) => void; onCerrar: () => void;
}) {
  const [c, setC] = useState(String(cantidad)), [p, setP] = useState(precio.toFixed(2));
  const nc = Number(c), np = Math.round(Number(p) * 100) / 100, mal = !(nc > 0) || nc > 9999 || !(np >= 0);
  const listo = (e?: React.FormEvent) => { e?.preventDefault(); if (!mal) onListo(nc, np); };
  return (
    <Modal abierto onCerrar={onCerrar} titulo={titulo} subtitulo={nueva ? 'Agregar con otra cantidad o precio' : 'Cambiar cantidad o precio'} icono="pencil" tamano="sm" onSubmit={listo}
      pie={<><Boton variante="ghost" onClick={onCerrar}>Cancelar</Boton><Boton variante="primary" icono="check" disabled={mal} onClick={() => listo()}>{nueva ? 'Agregar' : 'Listo'}</Boton></>}>
      <div className="ck-apilado">
        <div className="ck-field"><span className="ck-lbl">Cantidad</span>
          <div className="ps-paso">
            <Boton variante="ghost" icono="minus" aria-label="Uno menos" disabled={nc <= 1} onClick={() => setC(String(Math.max(1, nc - 1)))} />
            <input className="ck-input vt-num" type="number" inputMode="decimal" min="0.01" step="any" value={c} aria-label="Cantidad" autoFocus onChange={(e) => setC(e.target.value)} />
            <Boton variante="ghost" icono="plus" aria-label="Uno más" onClick={() => setC(String((nc || 0) + 1))} />
          </div></div>
        <label className="ck-field"><span className="ck-lbl">Precio unitario (RD$)</span>
          <input className="ck-input vt-num" type="number" inputMode="decimal" min="0" step="0.01" value={p} onChange={(e) => setP(e.target.value)} /></label>
        {!mal && <p className="ck-hint">Importe antes de ITBIS: RD$ <Contador valor={nc * np} decimales={2} /> {np !== precio && <>· precio del catálogo {dinero(precio)}</>}</p>}
      </div>
    </Modal>
  );
}
