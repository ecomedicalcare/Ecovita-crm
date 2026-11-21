import { useEffect, useState } from 'react';
import { CLASIF_RS, ORDEN_CLASIF, UMBRALES_RS0, limpiarUmbralesRs, type UmbralesRs } from '@ecovita/shared';
import { Boton, Modal, toast } from '@/kit';
import { invalidar } from '@/lib/consulta';
import { guardarUmbrales } from './api';

/**
 * Umbrales y pesos del Reporte de salud (M2, reporte-salud-2): cuándo alguien «requiere especialista», desde qué % se
 * genera cada recomendación, los pesos del índice y el mínimo de personas del modo «Para la empresa». Los de fábrica
 * son los del CRM y los aprobados por Carlos. Solo quien configura Evaluación médica.
 */
type Campo = [keyof UmbralesRs, string, string];
const CLINICOS: Campo[] = [['pa_sis', 'Presión sistólica desde', 'mmHg'], ['pa_dia', 'Presión diastólica desde', 'mmHg'], ['imc', 'IMC desde', 'kg/m²']];
const RECS: Campo[] = [['enfermedad', 'Enfermedad', '% de evaluados'], ['tabaco', 'Tabaquismo', '%'], ['alcohol', 'Alcohol', '%'], ['drogas', 'Sustancias', '%'], ['sedentarismo', 'Sedentarismo', '%']];

export function ModalUmbrales({ abierto, actual, onCerrar }: { abierto: boolean; actual: UmbralesRs; onCerrar: () => void }) {
  const [u, setU] = useState<UmbralesRs>(actual);
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => { if (abierto) setU(actual); }, [abierto, actual]);
  const num = (k: keyof UmbralesRs, t: string, uni: string) => (
    <label key={k} className="ck-field"><span className="ck-label">{t} <small className="ck-hint">({uni})</small></span>
      <input className="ck-input" type="number" inputMode="decimal" value={String(u[k])} onChange={(e) => setU({ ...u, [k]: Number(e.target.value) })} /></label>);
  const guardar = async () => {
    setOcupado(true);
    try { const r = await guardarUmbrales(limpiarUmbralesRs(u)); toast('ok', r.mensaje); invalidar('/api/reporte-salud/'); onCerrar(); }
    catch (e) { toast('error', (e as Error).message); } finally { setOcupado(false); }
  };
  return (
    <Modal abierto={abierto} onCerrar={onCerrar} titulo="Umbrales del reporte" icono="sliders-horizontal" tamano="lg"
      subtitulo="Cambian la clasificación, las recomendaciones y el índice de todos los reportes."
      pie={<><Boton onClick={() => setU(UMBRALES_RS0)}>Valores de fábrica</Boton><div className="ck-modal__foot-r"><Boton onClick={onCerrar}>Cancelar</Boton>
        <Boton variante="primary" icono="save" ocupado={ocupado} onClick={() => void guardar()}>Guardar</Boton></div></>}>
      <div className="rs-umb ck-apilado">
        <fieldset className="rs-umb__g"><legend>Requiere especialista (referido)</legend><div className="rs-umb__grid">{CLINICOS.map(([k, t, x]) => num(k, t, x))}</div></fieldset>
        <fieldset className="rs-umb__g"><legend>Recomendación automática desde</legend><div className="rs-umb__grid">{RECS.map(([k, t, x]) => num(k, t, x))}</div></fieldset>
        <fieldset className="rs-umb__g"><legend>Pesos del índice de salud (0–100)</legend><div className="rs-umb__grid">
          {ORDEN_CLASIF.map((k) => <label key={k} className="ck-field"><span className="ck-label">{CLASIF_RS[k].plural}</span>
            <input className="ck-input" type="number" min={0} max={100} value={u.pesos[k]} onChange={(e) => setU({ ...u, pesos: { ...u.pesos, [k]: Number(e.target.value) } })} /></label>)}
        </div></fieldset>
        <fieldset className="rs-umb__g"><legend>Para la empresa</legend><div className="rs-umb__grid">{num('minimo', 'Mínimo de personas por grupo', 'se muestra «< N»')}</div></fieldset>
      </div>
    </Modal>
  );
}
