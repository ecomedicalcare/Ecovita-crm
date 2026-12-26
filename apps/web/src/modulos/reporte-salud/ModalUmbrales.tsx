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
/** Rango que acepta cada umbral (el mismo que recorta limpiarUmbralesRs en shared y en la API). */
const RANGO: Partial<Record<keyof UmbralesRs, [number, number]>> = {
  pa_sis: [120, 220], pa_dia: [70, 140], imc: [25, 60], enfermedad: [1, 100], tabaco: [1, 100], alcohol: [1, 100], drogas: [1, 100], sedentarismo: [1, 100], minimo: [1, 20],
};
/** Texto de cada campo mientras se escribe: '' queda vacío (no se vuelve 0) hasta que se revisa al guardar. */
type Textos = Record<string, string>;
const textosDe = (u: UmbralesRs): Textos => ({
  ...Object.fromEntries(Object.keys(RANGO).map((k) => [k, String(u[k as keyof UmbralesRs])])),
  ...Object.fromEntries(ORDEN_CLASIF.map((k) => [`peso_${k}`, String(u.pesos[k])])),
});
const CLINICOS: Campo[] = [['pa_sis', 'Presión sistólica desde', 'En mmHg.'], ['pa_dia', 'Presión diastólica desde', 'En mmHg.'], ['imc', 'IMC desde', 'En kg/m².']];
const RECS: Campo[] = [['enfermedad', 'Enfermedad', 'En % de los evaluados.'], ['tabaco', 'Tabaquismo', 'En % de los evaluados.'], ['alcohol', 'Alcohol', 'En % de los evaluados.'], ['drogas', 'Sustancias', 'En % de los evaluados.'], ['sedentarismo', 'Sedentarismo', 'En % de los evaluados.']];

export function ModalUmbrales({ abierto, actual, onCerrar }: { abierto: boolean; actual: UmbralesRs; onCerrar: () => void }) {
  const [t, setT] = useState<Textos>(() => textosDe(actual));
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => { if (abierto) setT(textosDe(actual)); }, [abierto, actual]);
  const poner = (k: string, v: string) => setT((x) => ({ ...x, [k]: v }));
  const num = (k: keyof UmbralesRs, et: string, uni: string) => {
    const [min, max] = RANGO[k]!;
    return <CampoNumero key={k} etiqueta={et} ayuda={uni} decimales={k !== 'minimo'} min={min} max={max} obligatorio valor={t[k] ?? ''} onCambiar={(v) => poner(k, v)} />;
  };
  /** Antes de guardar: nada vacío ni fuera de su rango (antes se guardaba otro valor sin avisar). */
  const revisar = (): string | null => {
    for (const [k, [min, max]] of Object.entries(RANGO) as [string, [number, number]][]) {
      const v = t[k] ?? '', n = Number(v);
      if (v.trim() === '' || !Number.isFinite(n) || n < min || n > max) {
        const et = [...CLINICOS, ...RECS].find(([c]) => c === k)?.[1] ?? 'Mínimo de personas por grupo';
        return `«${et}» va de ${min} a ${max}.`;
      }
    }
    for (const k of ORDEN_CLASIF) {
      const v = t[`peso_${k}`] ?? '', n = Number(v);
      if (v.trim() === '' || !Number.isFinite(n) || n < 0 || n > 100) return `El peso de «${CLASIF_RS[k].plural}» va de 0 a 100.`;
    }
    return null;
  };
  const guardar = async () => {
    const error = revisar();
    if (error) return toast('error', error);
    const u = { ...Object.fromEntries(Object.keys(RANGO).map((k) => [k, Number(t[k])])), pesos: Object.fromEntries(ORDEN_CLASIF.map((k) => [k, Number(t[`peso_${k}`])])) };
    setOcupado(true);
    try { const r = await guardarUmbrales(limpiarUmbralesRs(u)); toast('ok', r.mensaje); invalidar('/api/reporte-salud/'); onCerrar(); }
    catch (e) { toast('error', (e as Error).message); } finally { setOcupado(false); }
  };
  return (
    <Modal abierto={abierto} onCerrar={onCerrar} titulo="Umbrales del reporte" icono="sliders-horizontal" tamano="lg"
      subtitulo="Cambian la clasificación, las recomendaciones y el índice de todos los reportes."
      pie={<><Boton variante="ghost" className="mr-auto" onClick={() => setT(textosDe(UMBRALES_RS0))}>Valores de fábrica</Boton><Boton onClick={onCerrar}>Cancelar</Boton>
        <Boton variante="primary" icono="save" ocupado={ocupado} onClick={() => void guardar()}>Guardar</Boton></>}>
      <Apilado>
        <Grupo t="Requiere especialista (referido)">{CLINICOS.map(([k, t, x]) => num(k, t, x))}</Grupo>
        <Grupo t="Recomendación automática desde">{RECS.map(([k, t, x]) => num(k, t, x))}</Grupo>
        <Grupo t="Pesos del índice de salud (0–100)">
          {ORDEN_CLASIF.map((k) => <CampoNumero key={k} etiqueta={CLASIF_RS[k].plural} min={0} max={100} obligatorio valor={t[`peso_${k}`] ?? ''} onCambiar={(v) => poner(`peso_${k}`, v)} />)}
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
