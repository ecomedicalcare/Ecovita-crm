import type { SeccionSoap } from '@ecovita/shared';
import { Icono } from '@/kit';

/** Riel «Progreso de la nota» (neSteps del CRM): anillo y pasos que llevan a cada sección; Análisis, Plan y médico son obligatorios. */
interface Props { fecha: boolean; evol: boolean; conteos: Record<SeccionSoap, { palabras: number }>; vitales: number; medico: boolean }
export function Progreso({ fecha, evol, conteos, vitales, medico }: Props) {
  const pasos: [string, string, boolean, string][] = [
    ['sec-datos', 'Datos y evolución', fecha && evol, ''],
    ['sec-subjetivo', 'Subjetivo', conteos.subjetivo.palabras > 0, `${conteos.subjetivo.palabras} pal.`],
    ['sec-vitales', 'Signos vitales', vitales > 0, vitales ? `${vitales}` : 'opcional'],
    ['sec-objetivo', 'Objetivo', conteos.objetivo.palabras > 0, `${conteos.objetivo.palabras} pal.`],
    ['sec-analisis', 'Análisis', conteos.analisis.palabras > 0, `${conteos.analisis.palabras} pal.`],
    ['sec-plan', 'Plan', conteos.plan.palabras > 0, `${conteos.plan.palabras} pal.`],
    ['', 'Médico que firma', medico, ''],
  ];
  const hechos = pasos.filter((p) => p[2]).length, pct = Math.round((hechos * 100) / pasos.length);
  const listo = conteos.analisis.palabras > 0 && conteos.plan.palabras > 0 && medico;
  return (
    <section className="ck-card nt-rail__c">
      <h3><Icono n="list-checks" /> Progreso de la nota</h3>
      <div className="ck-ringwrap"><span className="ck-ring" style={{ ['--ck-p' as string]: pct }}><b>{pct}%</b></span>
        <span className="ck-ringwrap__t"><b>{hechos} de {pasos.length} completos</b><small>{listo ? 'Lista para firmar.' : 'Completa Análisis, Plan y el médico para firmar.'}</small></span></div>
      <ol className="nt-pasos">{pasos.map(([id, t, ok, w]) => (
        <li key={t}><button type="button" className={`nt-paso${ok ? ' is-ok' : ''}`} onClick={() => document.getElementById(id || 'ntMedico')?.scrollIntoView({ behavior: 'smooth', block: 'center' })}>
          <Icono n={ok ? 'circle-check' : 'circle'} /> {t}{w && <small>{w}</small>}</button></li>))}</ol>
    </section>
  );
}
