import { useState } from 'react';
import { APTITUD_EVAL, SECCIONES_EVAL, autoVigentes, decisionDe, type FormEval } from '@ecovita/shared';
import { Boton, Icono, Modal } from '@/kit';
import { estadoSec } from './avance';
import type { Fe } from './useFormEval';

/**
 * «Completar y firmar esta evaluación» (evaluacion-2c parte 2, paso 15 del flujo de Carlos): resumen de lo que se firma
 * (médico, aptitud, diagnósticos, hallazgos), aviso de que ya no se podrá editar (para corregir habrá que reabrirla con
 * motivo) y la confirmación del médico. Al firmar, los hallazgos automáticos vigentes quedan guardados con la evaluación.
 */
const APT = Object.fromEntries(APTITUD_EVAL.map(([k, l, t]) => [k, [l, t]]));

export function ModalFirmar({ abierto, f, d, ocupado, cerrar, firmar }: { abierto: boolean; f: Fe; d: FormEval; ocupado: boolean; cerrar: () => void; firmar: () => void }) {
  const [ok, setOk] = useState(false);
  const med = d.medicos.find((m) => m.id === f.medico), apt = f.txt('aptitud');
  const vig = autoVigentes(f.auto, f.ex.decisiones), sinVer = vig.filter((h) => !decisionDe(h, f.ex.decisiones));
  const pend = SECCIONES_EVAL.filter(([s]) => ['is-empty', 'is-half'].includes(estadoSec(f.prog.sec[s], s)[0])).map(([, t]) => t);
  const salir = () => { setOk(false); cerrar(); };
  return (
    <Modal abierto={abierto} onCerrar={salir} titulo="Completar y firmar esta evaluación" icono="signature"
      subtitulo={d.codigo || 'Evaluación nueva'}
      pie={<div className="ck-modal__foot-r"><Boton variante="ghost" onClick={salir}>Revisar antes</Boton>
        <Boton variante="ok" icono="signature" ocupado={ocupado} disabled={!ok || !med} onClick={firmar}>Completar y firmar</Boton></div>}>
      <div className="ev-firmar">
        <p className="ev-firmar__aviso"><Icono n="lock" /><span>Al firmar, la evaluación queda <b>cerrada</b>: ya no se podrá editar. Si hay que corregirla, se reabre con su motivo (queda en el historial) y se vuelve a firmar.</span></p>
        <p className="ev-firmar__aviso is-hc"><Icono n="folder-heart" /><span>Lo que aporta (antecedentes, alergias, vacunas, medicación, signos vitales y diagnósticos) pasa a la <b>historia clínica</b> del paciente, solo donde no tiene dato; si no tiene expediente, se crea.</span></p>
        <dl className="ev-firmar__res">
          <div><dt>Médico que firma</dt><dd>{med ? `${med.titulo} ${med.nombre}` : <span className="ev-firmar__falta"><Icono n="triangle-alert" /> Falta elegirlo en «Médico, empresa y vigencia»</span>}</dd></div>
          <div><dt>Aptitud</dt><dd>{apt ? <span className={`ck-tag ck-tag--${APT[apt]?.[1] ?? 'info'}`}>{APT[apt]?.[0] ?? apt}</span> : <span className="ck-muted">Sin conclusión de aptitud</span>}</dd></div>
          <div><dt>Diagnósticos CIE-10</dt><dd>{f.ex.diagnosticos.length ? f.ex.diagnosticos.map((x) => x.codigo || x.nombre).join(' · ') : <span className="ck-muted">Ninguno</span>}</dd></div>
          <div><dt>Hallazgos automáticos</dt><dd>{vig.length} vigente(s){sinVer.length > 0 && <span className="ev-firmar__falta"> · {sinVer.length} sin verificar: se guardarán como están</span>}</dd></div>
          <div><dt>Vigencia</dt><dd>{f.dias > 0 ? `${f.dias} días desde hoy` : <span className="ck-muted">Sin vigencia</span>}</dd></div>
          <div><dt>Avance</dt><dd>{f.prog.pct}%{pend.length > 0 && <small className="ck-muted"> · incompletas: {pend.slice(0, 5).join(', ')}{pend.length > 5 ? '…' : ''}</small>}</dd></div>
        </dl>
        <label className={`ev-mop${ok ? ' is-on' : ''}`}><input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} />
          <span>Revisé la evaluación y la firmo como médico responsable.</span></label>
      </div>
    </Modal>
  );
}
