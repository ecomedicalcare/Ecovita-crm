import { useEffect, useRef, useState } from 'react';
import type { EstudioPacs } from '@ecovita/shared';
import { Campo, CampoArea, Icono, toast } from '@/kit';
import { Spinner } from '@/components/ui/spinner';
import { cn } from '@/lib/utils';
import { SeccionPacs } from '../comun/Bloques';
import * as api from '../api';

/**
 * Referencia (opcional): médico solicitante e indicación clínica con guardado automático (pausa de 1,2 s al escribir o
 * al salir del campo), estado visible y aviso si se sale con cambios sin guardar. Lo escrito se refleja en vivo en
 * «Datos del estudio» y en «Control del estudio». Bloqueada con el informe firmado, cancelado o entregado.
 */
type Est = '' | 'wait' | 'busy' | 'ok' | 'error';
const TXT: Record<Est, [string, string, string]> = { '': ['', '', ''], wait: ['Sin guardar', 'pencil', 'text-muted-foreground'], busy: ['Guardando…', '', 'text-muted-foreground'],
  ok: ['Guardado', 'cloud-check', 'text-ok-texto'], error: ['No se guardó', 'triangle-alert', 'text-destructive-texto'] };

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
  const [tx, ic, tono] = TXT[est];
  return (
    <SeccionPacs titulo={<>Referencia <span className="text-xs font-medium text-muted-foreground">opcional</span></>} icono="notebook-text"
      extra={<span className={cn('inline-flex items-center gap-1.5 text-xs font-semibold [&>svg]:size-3.5', tono)} role="status" aria-live="polite">
        {tx && <>{est === 'busy' ? <Spinner /> : <Icono n={ic} />}<span>{tx}</span></>}</span>}>
      <div className="grid gap-4">
        <Campo etiqueta="Médico solicitante" maxLength={150} placeholder="Médico que refiere al paciente" value={sol} disabled={bloqueada} onChange={(x) => setSol(x.target.value)} onBlur={() => void guardar()} />
        <CampoArea etiqueta="Indicación clínica" rows={2} placeholder="Motivo de la solicitud, diagnóstico presuntivo…" value={ind} disabled={bloqueada} onChange={(x) => setInd(x.target.value)} onBlur={() => void guardar()} />
      </div>
      {bloqueada && <p className="m-0 flex items-center gap-2 text-sm text-muted-foreground [&>svg]:size-4"><Icono n="lock" /> {e.informe?.estado === 'final' ? 'El informe está firmado: corrígelo para cambiar la referencia.' : 'El estudio está cerrado.'}</p>}
    </SeccionPacs>
  );
}
