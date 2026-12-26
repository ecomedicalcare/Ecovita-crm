import { Boton, Modal, confirmar, toast } from '@/kit';
import { usePad } from './usePad';

/**
 * El pad de firma para el paciente (o su representante) y para el testigo, en el Modal del kit (Parte B, 26-dic-2026;
 * antes .firma-modal de ci-2.css). El lienzo es blanco también en oscuro: la firma se guarda con tinta oscura.
 */
const ALTO = (w: number) => Math.max(180, Math.min(260, Math.round(w * 0.36)));
export function PadModal({ titulo, cerrar, guardar }: { titulo: string | null; cerrar: () => void; guardar: (url: string) => void }) {
  const p = usePad(!!titulo, { min: 1.2, max: 3.0, color: '#1e293b', alto: ALTO });
  const ok = () => {
    const url = p.imagen();
    if (!url) { void confirmar({ icon: 'warning', title: 'Firma vacía', text: 'Dibuje la firma antes de guardar.', showCancelButton: false }); return; }
    guardar(url); cerrar(); toast('ok', titulo === 'Firma del testigo' ? 'Firma del testigo registrada' : 'Firma registrada');
  };
  return (
    <Modal abierto={!!titulo} onCerrar={cerrar} titulo={titulo ?? ''} icono="pen-line"
      pie={<><Boton variante="ghost" icono="trash-2" className="mr-auto" onClick={p.limpiar}>Limpiar</Boton>
        <Boton variante="ghost" onClick={cerrar}>Cancelar</Boton><Boton variante="primary" icono="check" onClick={ok}>Guardar firma</Boton></>}>
      <div className="flex flex-col gap-2">
        <p className="text-center text-sm text-muted-foreground">Firme dentro del recuadro con el dedo, el lápiz o el mouse.</p>
        <div className="relative touch-none overflow-hidden rounded-xl border-2 border-dashed border-primary/40 bg-hoja-dl">
          <canvas ref={p.ref} className="block w-full cursor-crosshair touch-none" aria-label={titulo ?? 'Firma'} />
          {p.vacio && <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-3 text-center text-xs font-semibold tracking-wider text-hoja-dl-suave uppercase">Firme aquí</span>}
        </div>
      </div>
    </Modal>
  );
}
