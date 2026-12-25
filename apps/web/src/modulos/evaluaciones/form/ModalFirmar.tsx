import { useState } from 'react';
import { APTITUD_EVAL, SECCIONES_EVAL, autoVigentes, decisionDe, type FormEval } from '@ecovita/shared';
import { Boton, Modal } from '@/kit';
import { Aviso } from '@/components/ecognia/Bloques';
import { Casilla } from '@/components/ecognia/Chips';
import { Insignia } from '@/components/ecognia/Insignias';
import type { ReactNode } from 'react';
import { estadoSec } from './avance';
import { TONO } from './clases';
import type { Fe } from './useFormEval';

/**
 * «Completar y firmar esta evaluación» (evaluacion-2c parte 2, paso 15 del flujo de Carlos): resumen de lo que se firma
 * (médico, aptitud, diagnósticos, hallazgos), aviso de que ya no se podrá editar (para corregir habrá que reabrirla con
 * motivo) y la confirmación del médico. Al firmar, los hallazgos automáticos vigentes quedan guardados con la evaluación.
 */
const APT = Object.fromEntries(APTITUD_EVAL.map(([k, l, t]) => [k, [l, TONO[t]] as const]));

const Fila = ({ t, children }: { t: string; children: ReactNode }) => (
  <div className="grid gap-1 border-b border-border py-2 last:border-b-0 sm:grid-cols-3 sm:gap-4"><dt className="text-sm text-muted-foreground">{t}</dt><dd className="m-0 min-w-0 text-sm font-medium break-words sm:col-span-2">{children}</dd></div>
);
const MEDICO_EN = SECCIONES_EVAL.find(([s]) => s === 'cierre')?.[1] ?? 'Médico, empresa y vigencia';
const CORTO: Record<string, string> = { apto: 'Apto', apto_restricciones: 'Apto con restricciones', pendiente: 'Pendiente', no_apto: 'No apto' };
const APAGADO = 'font-normal text-muted-foreground';

export function ModalFirmar({ abierto, f, d, ocupado, cerrar, firmar }: { abierto: boolean; f: Fe; d: FormEval; ocupado: boolean; cerrar: () => void; firmar: () => void }) {
  const [ok, setOk] = useState(false);
  const med = d.medicos.find((m) => m.id === f.medico), apt = f.txt('aptitud');
  const vig = autoVigentes(f.auto, f.ex.decisiones), sinVer = vig.filter((h) => !decisionDe(h, f.ex.decisiones));
  const pend = SECCIONES_EVAL.filter(([s]) => ['vacio', 'medio'].includes(estadoSec(f.prog.sec[s], s)[0])).map(([, t]) => t);
  const salir = () => { setOk(false); cerrar(); };
  return (
    <Modal abierto={abierto} onCerrar={salir} titulo="Completar y firmar esta evaluación" icono="signature"
      subtitulo={d.codigo || 'Evaluación nueva'}
      pie={<><Boton variante="ghost" onClick={salir}>Revisar antes</Boton>
        <Boton variante="ok" icono="signature" ocupado={ocupado} disabled={!ok || !med} onClick={firmar}>Completar y firmar</Boton></>}>
      <div className="flex min-w-0 flex-col gap-6">
        <div className="grid gap-2">
          <Aviso tono="aviso" icono="lock">Al firmar, la evaluación queda <b>cerrada</b>. Para corregirla hay que reabrirla con su motivo (queda en el historial) y volver a firmarla.</Aviso>
          <Aviso tono="info" icono="folder-heart">Lo que aporta (antecedentes, alergias, vacunas, medicación, signos vitales y diagnósticos) pasa a la <b>historia clínica</b> del paciente, solo donde no tiene dato; si no tiene expediente, se crea.</Aviso>
          {!med && <Aviso tono="peligro">Falta elegir el médico que firma en «{MEDICO_EN}».</Aviso>}
        </div>
        <dl className="m-0 grid">
          <Fila t="Médico que firma">{med ? `${med.titulo} ${med.nombre}` : <span className={APAGADO}>Sin elegir</span>}</Fila>
          <Fila t="Aptitud">{apt ? <Insignia tono={APT[apt]?.[1] ?? 'info'}>{CORTO[apt] ?? APT[apt]?.[0] ?? apt}</Insignia> : <span className={APAGADO}>Sin conclusión de aptitud</span>}</Fila>
          <Fila t="Diagnósticos CIE-10">{f.ex.diagnosticos.length ? f.ex.diagnosticos.map((x) => x.codigo || x.nombre).join(' · ') : <span className={APAGADO}>Ninguno</span>}</Fila>
          <Fila t="Hallazgos automáticos">{vig.length} vigente(s){sinVer.length > 0 && <span className="text-aviso-texto"> · {sinVer.length} sin verificar: se guardarán como están</span>}</Fila>
          <Fila t="Vigencia">{f.dias > 0 ? `${f.dias} días desde hoy` : <span className={APAGADO}>Sin vigencia</span>}</Fila>
          <Fila t="Avance">{f.prog.pct}%{pend.length > 0 && <span className={APAGADO}> · incompletas: {pend.slice(0, 5).join(', ')}{pend.length > 5 ? ` y ${pend.length - 5} más` : ''}</span>}</Fila>
        </dl>
        <Casilla className="pointer-coarse:items-center pointer-coarse:[&_label]:min-h-12" etiqueta="Revisé la evaluación y la firmo como médico responsable." checked={ok} onCheckedChange={(x) => setOk(x === true)} />
      </div>
    </Modal>
  );
}
