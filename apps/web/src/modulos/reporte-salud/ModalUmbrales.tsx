import { useEffect, useState } from 'react';
import { CLASIF_RS, ORDEN_CLASIF, UMBRALES_RS0, limpiarUmbralesRs, type UmbralesRs } from '@ecovita/shared';
import type { ReactNode } from 'react';
import { Apilado, Boton, CampoNumero, Modal, Rotulo, toast } from '@/kit';
import { invalidar } from '@/lib/consulta';
import { guardarUmbrales } from './api';

/**
 * Umbrales y pesos del Reporte de salud (M2, reporte-salud-2): cuándo alguien «requiere especialista», desde qué % se
 * genera cada recomendación, los pesos del índice y el mínimo de personas del modo «Para la empresa». Los de fábrica
 * son los del CRM y los aprobados por Carlos. Solo quien configura Evaluación médica.
 */
type Campo = [keyof UmbralesRs, string, string];
const CLINICOS: Campo[] = [['pa_sis', 'Presión sistólica desde', 'En mmHg.'], ['pa_dia', 'Presión diastólica desde', 'En mmHg.'], ['imc', 'IMC desde', 'En kg/m².']];
const RECS: Campo[] = [['enfermedad', 'Enfermedad', 'En % de los evaluados.'], ['tabaco', 'Tabaquismo', 'En % de los evaluados.'], ['alcohol', 'Alcohol', 'En % de los evaluados.'], ['drogas', 'Sustancias', 'En % de los evaluados.'], ['sedentarismo', 'Sedentarismo', 'En % de los evaluados.']];

export function ModalUmbrales({ abierto, actual, onCerrar }: { abierto: boolean; actual: UmbralesRs; onCerrar: () => void }) {
  const [u, setU] = useState<UmbralesRs>(actual);
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => { if (abierto) setU(actual); }, [abierto, actual]);
  const num = (k: keyof UmbralesRs, t: string, uni: string) => (
    <CampoNumero key={k} etiqueta={t} ayuda={uni} decimales valor={String(u[k])} onCambiar={(v) => setU({ ...u, [k]: Number(v) })} />);
  const guardar = async () => {
    setOcupado(true);
    try { const r = await guardarUmbrales(limpiarUmbralesRs(u)); toast('ok', r.mensaje); invalidar('/api/reporte-salud/'); onCerrar(); }
    catch (e) { toast('error', (e as Error).message); } finally { setOcupado(false); }
  };
  return (
    <Modal abierto={abierto} onCerrar={onCerrar} titulo="Umbrales del reporte" icono="sliders-horizontal" tamano="lg"
      subtitulo="Cambian la clasificación, las recomendaciones y el índice de todos los reportes."
      pie={<><Boton variante="ghost" className="mr-auto" onClick={() => setU(UMBRALES_RS0)}>Valores de fábrica</Boton><Boton onClick={onCerrar}>Cancelar</Boton>
        <Boton variante="primary" icono="save" ocupado={ocupado} onClick={() => void guardar()}>Guardar</Boton></>}>
      <Apilado>
        <Grupo t="Requiere especialista (referido)">{CLINICOS.map(([k, t, x]) => num(k, t, x))}</Grupo>
        <Grupo t="Recomendación automática desde">{RECS.map(([k, t, x]) => num(k, t, x))}</Grupo>
        <Grupo t="Pesos del índice de salud (0–100)">
          {ORDEN_CLASIF.map((k) => <CampoNumero key={k} etiqueta={CLASIF_RS[k].plural} min={0} max={100} valor={String(u.pesos[k])} onCambiar={(v) => setU({ ...u, pesos: { ...u.pesos, [k]: Number(v) } })} />)}
        </Grupo>
        <Grupo t="Para la empresa">{num('minimo', 'Mínimo de personas por grupo', 'Los grupos más pequeños se muestran «< N».')}</Grupo>
      </Apilado>
    </Modal>
  );
}

/** Grupo de campos con su título; dos o tres columnas según el ancho. */
function Grupo({ t, children }: { t: string; children: ReactNode }) {
  return (
    <fieldset className="m-0 min-w-0 border-0 p-0">
      <legend className="pb-2"><Rotulo clase="uppercase tracking-wider text-muted-foreground">{t}</Rotulo></legend>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">{children}</div>
    </fieldset>
  );
}
