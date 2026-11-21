import { forwardRef, useImperativeHandle } from 'react';
import { Boton, Icono } from '@/kit';
import { usePad } from '../medicolegal/firma/usePad';

/** Dos firmas en pantalla (quien entrega y quien recibe), opcionales; se guardan una sola vez en el comprobante (E7). */
export interface FirmasRef { leer: () => { firma_responsable: string; firma_receptor: string } }
const OPC = { min: 0.6, max: 2.2, color: '#0f172a', alto: () => 120 };

function Pad({ titulo, nombre, pad }: { titulo: string; nombre: string; pad: ReturnType<typeof usePad> }) {
  return (
    <div className="iv-firma">
      <div className="iv-firma__cab"><span><Icono n="signature" /> {titulo}</span>{!pad.vacio && <Boton variante="ghost" tamano="sm" icono="eraser" onClick={pad.limpiar}>Borrar</Boton>}</div>
      <div className="iv-firma__lienzo"><canvas ref={pad.ref} aria-label={`Firma: ${titulo}`} />{pad.vacio && <span className="iv-firma__ph">Firme aquí</span>}</div>
      <small className="iv-firma__n">{nombre || '—'}</small>
    </div>
  );
}

export const Firmas = forwardRef<FirmasRef, { activo: boolean; responsable: string; receptor: string; tipo: 'entrada' | 'salida' }>(function Firmas({ activo, responsable, receptor, tipo }, ref) {
  const a = usePad(activo, OPC), b = usePad(activo, OPC);
  useImperativeHandle(ref, () => ({ leer: () => ({ firma_responsable: a.imagen(), firma_receptor: b.imagen() }) }), [a, b]);
  return (
    <div className="iv-firmas">
      <Pad titulo={tipo === 'entrada' ? 'Recibe en almacén' : 'Entrega (almacén)'} nombre={responsable} pad={a} />
      <Pad titulo={tipo === 'entrada' ? 'Entrega (proveedor)' : 'Recibe (área)'} nombre={receptor} pad={b} />
    </div>
  );
});
