import { ESTADO_PACS, type EstadoPacs, type EstudioPacs } from '@ecovita/shared';
import { Icono, confirmar, fechaHora, toast } from '@/kit';
import * as api from '../api';

/** Flujo del estudio (solicitado → entregado) con sus fechas y «Marcar» en los pasos siguientes; cancelado lo detiene. */
const FLUJO: EstadoPacs[] = ['solicitado', 'en_proceso', 'completado', 'informado', 'entregado'];

export function Pasos({ e, puede, cambio }: { e: EstudioPacs; puede: boolean; cambio: () => void }) {
  const cancelado = e.estado === 'cancelado', act = FLUJO.indexOf(e.estado), avanza = puede && !['cancelado', 'entregado'].includes(e.estado);
  const fechas: Partial<Record<EstadoPacs, string | null>> = { solicitado: e.solicitado, completado: e.realizado, informado: e.informado, entregado: e.entregado };
  const marcar = async (k: EstadoPacs) => {
    const l = ESTADO_PACS[k].l;
    const r = await confirmar({ icon: 'question', title: `¿Marcar como «${l}»?`, text: 'El flujo del estudio avanza y queda registrada la fecha.', confirmButtonText: `Marcar como ${l}` });
    if (!r.isConfirmed) return;
    try { const d = await api.enviar<{ msg: string }>('estado', { estudio_id: e.id, estado: k }); toast('ok', d.msg); cambio(); } catch (x) { toast('error', (x as Error).message); }
  };
  return (
    <ol className={`px-steps${cancelado ? ' is-cancel' : ''}`} aria-label="Flujo del estudio">
      {FLUJO.map((k, i) => { const hecho = !cancelado && i <= act, actual = !cancelado && i === act, sig = avanza && i > act; return (
        <li key={k} className={`px-step${hecho ? ' is-done' : ''}${actual ? ' is-now' : ''}`} aria-current={actual ? 'step' : undefined}>
          <span className="px-step__dot">{hecho ? <Icono n="check" /> : i + 1}</span>
          <span className="px-step__t"><b>{ESTADO_PACS[k].l}</b><small>{hecho && fechas[k] ? fechaHora(fechas[k]) : ' '}</small></span>
          {sig && <button type="button" className="px-step__go" title={`Marcar como ${ESTADO_PACS[k].l}`} onClick={() => void marcar(k)}><Icono n="arrow-right" /> Marcar</button>}
        </li>); })}
      {cancelado && <li className="px-step px-step--cancel"><span className="px-step__dot"><Icono n="ban" /></span><span className="px-step__t"><b>Cancelado</b><small>El flujo está detenido</small></span></li>}
    </ol>
  );
}
