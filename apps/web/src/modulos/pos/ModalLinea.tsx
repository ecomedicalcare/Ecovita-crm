import { useState } from 'react';
import { Apilado, Boton, CampoNumero, Modal } from '@/kit';
import { Input } from '@/components/ui/input';
import { NUM, PASOS, Paso, QUITAR } from './piezas';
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
      pie={<>{enRecibo && <Boton variante="ghost" icono="trash-2" className={QUITAR} onClick={onQuitar}>Quitar</Boton>}
        <Boton variante="ghost" onClick={onCerrar}>Cancelar</Boton>
        <Boton variante="primary" icono="check" disabled={mal} onClick={() => guardar()}>{enRecibo ? 'Aplicar' : 'Agregar'}</Boton></>}>
      <Apilado>
        <div className="grid gap-2"><span className="text-xs font-bold tracking-wide" id="pos-cant">Cantidad</span>
          <div className={PASOS} role="group" aria-labelledby="pos-cant">
            {[1, 2, 3, 5, 10].map((n) => <Paso key={n} on={nc === n} onClick={() => setC(String(n))}>{n}</Paso>)}
            <Input className={`${NUM} min-h-12 flex-1 basis-28`} type="number" min="0.01" step="any" inputMode="decimal" value={c} aria-label="Otra cantidad" onChange={(e) => setC(e.target.value)} />
          </div>
        </div>
        <CampoNumero etiqueta="Precio unitario" unidad="RD$" decimales min={0} claseEntrada={NUM} valor={p} onCambiar={setP}
          ayuda={np !== item.precio && p !== '' ? 'Precio cambiado para esta venta (el catálogo no cambia).' : undefined} />
      </Apilado>
    </Modal>
  );
}
