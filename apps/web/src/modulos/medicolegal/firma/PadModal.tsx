import { createPortal } from 'react-dom';
import { Icono, confirmar, toast } from '@/kit';
import { usePad } from './usePad';

/** #modalFirmaPaciente: el mismo pad de siempre, para el paciente (o representante) y para el testigo. */
const ALTO = (w: number) => Math.max(180, Math.min(260, Math.round(w * 0.36)));
export function PadModal({ titulo, cerrar, guardar }: { titulo: string | null; cerrar: () => void; guardar: (url: string) => void }) {
  const p = usePad(!!titulo, { min: 1.2, max: 3.0, color: '#1e293b', alto: ALTO });
  if (!titulo) return null;
  const ok = () => {
    const url = p.imagen();
    if (!url) { void confirmar({ icon: 'warning', title: 'Firma vacía', text: 'Dibuje la firma antes de guardar.', showCancelButton: false, confirmButtonColor: '#4f46e5' }); return; }
    guardar(url); cerrar(); toast('ok', titulo === 'Firma del testigo' ? 'Firma del testigo registrada' : 'Firma registrada');
  };
  return createPortal(
    <div className="firma-modal-overlay is-open" role="dialog" aria-modal="true" aria-labelledby="firmaModalTitle" style={{ display: 'flex' }} onClick={(e) => { if (e.target === e.currentTarget) cerrar(); }}
      onKeyDown={(e) => { if (e.key === 'Escape') cerrar(); }}>
      <div className="firma-modal">
        <div className="firma-modal__header"><span id="firmaModalTitle"><Icono n="pen-line" /> {titulo}</span>
          <button type="button" className="firma-modal__close" onClick={cerrar} aria-label="Cerrar"><Icono n="x" /></button></div>
        <div className="firma-modal__body"><p className="firma-modal__instruction">Firme dentro del recuadro con el dedo, el lápiz o el mouse.</p>
          <div className="firma-canvas-wrap"><canvas ref={p.ref} className="firma-canvas" /><div className="firma-canvas-label">Firme aquí</div></div></div>
        <div className="firma-modal__footer">
          <button type="button" className="firma-btn firma-btn--ghost" onClick={p.limpiar}><Icono n="trash-2" /> Limpiar</button>
          <div style={{ display: 'flex', gap: '.6rem' }}><button type="button" className="firma-btn firma-btn--cancel" onClick={cerrar}>Cancelar</button>
            <button type="button" className="firma-btn firma-btn--confirm" onClick={ok}><Icono n="check" /> Guardar firma</button></div>
        </div>
      </div>
    </div>, document.body);
}
