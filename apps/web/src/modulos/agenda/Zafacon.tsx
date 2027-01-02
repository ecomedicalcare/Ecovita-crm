import { useNavigate } from 'react-router-dom';
import { rutaPapelera } from '../papelera/enlace';

/**
 * El zafacón de la Agenda: mientras arrastras una cita aparece grande abajo al centro (la esquina derecha es de Eco Jarvis) y la
 * tapa se abre al pasar encima; al soltarla ahí, la cita cae dentro y va a la papelera. En la computadora está siempre a mano en
 * pequeño; en celular y tablet solo aparece al arrastrar (Carlos, 3-dic-2026), para no tapar la franja libre de la rejilla.
 * pap-5 (P4): ya no tiene su propia lista. Al tocarlo se abre la pestaña Agenda de la Papelera general, que es donde se restaura.
 */
export function Zafacon() {
  const ir = useNavigate();
  return (
    <div className="zafa-caja print:hidden">
      <button type="button" className="ag-zafa group/zafa relative grid size-11 cursor-pointer place-items-center rounded-full border-2 border-destructive/55 bg-card p-0 text-destructive zafacon hover:scale-106 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-primary active:scale-94 [&.is-blanco]:scale-115 [&.is-blanco]:bg-destructive [&.is-blanco]:text-white [&_svg]:size-11/20 [&_svg]:overflow-visible"
        aria-label="Ver las citas en la papelera" title="Suelta aquí una cita para borrarla · toca para ver las borradas" onClick={() => ir(rutaPapelera('agenda'))}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path className="fill-current" d="M6 8h12l-1 12.5c-.05.85-.75 1.5-1.6 1.5H8.6c-.85 0-1.55-.65-1.6-1.5L6 8Z" />
          <rect x="9" y="11" width="1.6" height="7" rx=".8" className="fill-white/55" /><rect x="13.4" y="11" width="1.6" height="7" rx=".8" className="fill-white/55" />
          <g className="tapa-zafa"><rect x="4" y="6" width="16" height="2" rx="1" /><path d="M9.5 6 10 4h4l.5 2" /></g>
        </svg>
      </button>
    </div>
  );
}
