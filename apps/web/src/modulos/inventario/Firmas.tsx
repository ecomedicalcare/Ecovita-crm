import { forwardRef, useImperativeHandle } from 'react';
import { Boton, Icono } from '@/kit';
import { usePad } from '../medicolegal/firma/usePad';

/** Dos firmas en pantalla (quien entrega y quien recibe), opcionales; se guardan una sola vez en el comprobante (E7). */
export interface FirmasRef { leer: () => { firma_responsable: string; firma_receptor: string } }
const OPC = { min: 0.6, max: 2.2, color: '#0f172a', alto: () => 120 };

function Pad({ titulo, nombre, pad }: { titulo: string; nombre: string; pad: ReturnType<typeof usePad> }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex min-h-8 items-center justify-between gap-2 text-sm font-bold"><span className="inline-flex items-center gap-1 [&>svg]:size-4"><Icono n="signature" /> {titulo}</span>{!pad.vacio && <Boton variante="ghost" tamano="sm" icono="eraser" onClick={pad.limpiar}>Borrar</Boton>}</div>
      {/* El lienzo de la firma siempre blanco (como el papel), también en oscuro */}
      <div className="relative h-30 touch-none rounded-lg border border-dashed border-border bg-white"><canvas ref={pad.ref} className="block cursor-crosshair" aria-label={`Firma: ${titulo}`} />{pad.vacio && <span className="pointer-events-none absolute inset-0 grid place-items-center text-sm text-black/60">Firme aquí</span>}</div>
      <small className="text-center text-xs text-muted-foreground">{nombre || '—'}</small>
    </div>
  );
}

export const Firmas = forwardRef<FirmasRef, { activo: boolean; responsable: string; receptor: string; tipo: 'entrada' | 'salida' }>(function Firmas({ activo, responsable, receptor, tipo }, ref) {
  const a = usePad(activo, OPC), b = usePad(activo, OPC);
  useImperativeHandle(ref, () => ({ leer: () => ({ firma_responsable: a.imagen(), firma_receptor: b.imagen() }) }), [a, b]);
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <Pad titulo={tipo === 'entrada' ? 'Recibe en almacén' : 'Entrega (almacén)'} nombre={responsable} pad={a} />
      <Pad titulo={tipo === 'entrada' ? 'Entrega (proveedor)' : 'Recibe (área)'} nombre={receptor} pad={b} />
    </div>
  );
});
