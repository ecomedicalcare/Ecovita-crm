import { useEffect, useRef, useState } from 'react';
import type { EstudioPacs } from '@ecovita/shared';
import { Icono, toast } from '@/kit';
import * as api from '../api';

/**
 * Referencia (opcional): médico solicitante e indicación clínica con guardado automático (pausa de 1,2 s al escribir o
 * al salir del campo), estado visible y aviso si se sale con cambios sin guardar. Lo escrito se refleja en vivo en
 * «Datos del estudio» y en «Control del estudio». Bloqueada con el informe firmado, cancelado o entregado.
 */
type Est = '' | 'wait' | 'busy' | 'ok' | 'error';
const TXT: Record<Est, [string, string]> = { '': ['', ''], wait: ['Sin guardar', 'pencil'], busy: ['Guardando…', 'loader'], ok: ['Guardado', 'cloud-check'], error: ['No se guardó', 'triangle-alert'] };

export function Referencia({ e, bloqueada, onCambio }: { e: EstudioPacs; bloqueada: boolean; onCambio: (sol: string, ind: string) => void }) {
  const [sol, setSol] = useState(e.solicitante), [ind, setInd] = useState(e.indicacion), [est, setEst] = useState<Est>('');
  const ultimo = useRef(JSON.stringify([e.solicitante.trim(), e.indicacion.trim()])), t = useRef(0), curso = useRef(false), pend = useRef(false);
  const valor = () => JSON.stringify([sol.trim(), ind.trim()]);
  const guardar = async (v = valor()) => {
    if (v === ultimo.current) return;
    if (curso.current) { pend.current = true; return; }
    curso.current = true; setEst('busy');
    try {
      const [s1, i1] = JSON.parse(v) as [string, string];
      await api.enviar('referencia', { estudio_id: e.id, medico_solicitante_texto: s1, indicacion_clinica: i1 });
      ultimo.current = v; setEst(valor() === v ? 'ok' : 'wait');
    } catch (x) { setEst('error'); toast('error', (x as Error).message); }
    finally { curso.current = false; if (pend.current) { pend.current = false; void guardar(); } }
  };
  useEffect(() => {
    onCambio(sol.trim(), ind.trim());
    const v = valor();
    if (v === ultimo.current) return;
    setEst('wait'); window.clearTimeout(t.current); t.current = window.setTimeout(() => void guardar(v), 1200);
    return () => window.clearTimeout(t.current);
  }, [sol, ind]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const salir = (ev: BeforeUnloadEvent) => { if (valor() !== ultimo.current) { ev.preventDefault(); ev.returnValue = ''; } };
    window.addEventListener('beforeunload', salir); return () => window.removeEventListener('beforeunload', salir);
  });
  const [tx, ic] = TXT[est];
  return (
    <section className="ck-card px-sec">
      <h2 className="px-sec__t"><Icono n="notebook-text" /> Referencia <span className="ck-muted px-opt">opcional</span>
        <span className="px-refst" data-tipo={est} role="status" aria-live="polite">{tx && <><Icono n={ic} /><span>{tx}</span></>}</span></h2>
      <label className="ck-field"><span className="ck-label">Médico solicitante</span>
        <input className="ck-input" maxLength={150} placeholder="Médico que refiere al paciente" value={sol} disabled={bloqueada} onChange={(x) => setSol(x.target.value)} onBlur={() => void guardar()} /></label>
      <label className="ck-field"><span className="ck-label">Indicación clínica</span>
        <textarea className="ck-textarea" rows={2} placeholder="Motivo de la solicitud, diagnóstico presuntivo…" value={ind} disabled={bloqueada} onChange={(x) => setInd(x.target.value)} onBlur={() => void guardar()} /></label>
      {bloqueada && <p className="ck-hint"><Icono n="lock" /> {e.informe?.estado === 'final' ? 'El informe está firmado: reábrelo para cambiar la referencia.' : 'El estudio está cerrado.'}</p>}
    </section>
  );
}
