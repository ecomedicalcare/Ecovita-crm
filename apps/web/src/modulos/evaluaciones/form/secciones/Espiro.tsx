import { leerEspiro, type EspiroEval, type Extraido, type FormEval } from '@ecovita/shared';
import { CampoArea, CampoNumero, Seleccion } from '@/kit';
import { NotaCampo } from '@/components/ecognia/Bloques';
import { AREA, AYUDA, LEER_LISTA, REJA_CIFRAS, TONO } from '../clases';
import { cn } from '@/lib/utils';
import { SeRealizo, SinPrueba } from '../Prueba';
import { Adjuntos } from '../Adjuntos';
import type { Sugerencia } from '../Hallazgos';
import { Seccion } from '../Seccion';
import type { Fe } from '../useFormEval';

/**
 * Espirometría (evaluacion-2b): FVC y FEV1 (litros y % del predicho) y FEV1/FVC, que se calcula solo si faltan; patrón
 * (normal, obstructivo, restrictivo o mixto) con su gravedad por FEV1 % y calidad de la prueba (A–F).
 */
type Num = 'fvc' | 'fvc_pct' | 'fev1' | 'fev1_pct' | 'ratio';
const CAMPOS: [Num, string, string, number, number][] = [['fvc', 'FVC', 'L', 0, 12], ['fvc_pct', 'FVC del predicho', '%', 0, 200], ['fev1', 'FEV1', 'L', 0, 12], ['fev1_pct', 'FEV1 del predicho', '%', 0, 200], ['ratio', 'FEV1/FVC', '%', 0, 100]];

export function Espiro({ f, d }: { f: Fe; d: FormEval }) {
  const p = f.ex.pruebas, s = p.espiro;
  const set = (c: Partial<EspiroEval>) => {
    const n = { ...s, ...c };
    if (('fvc' in c || 'fev1' in c) && n.fvc && n.fev1) n.ratio = Math.round((n.fev1 / n.fvc) * 1000) / 10; // FEV1/FVC automático
    f.ponerEx('pruebas', { ...p, espiro: n });
  };
  const aplicar = (r: Extraido) => r.espiro && f.ponerEx('pruebas', { ...p, espiro: { ...s, hecha: true, ...Object.fromEntries(Object.entries(r.espiro).filter(([, v]) => v != null)) } });
  const l = leerEspiro(s), sug: Sugerencia[] = l && l[2] ? [[l[0], l[2]]] : [];
  return (
    <Seccion id="espiro" f={f} sugerencias={sug}
      extra={<SeRealizo hecha={s.hecha} ro={f.ro} poner={(hecha) => set({ hecha })} />}>
      {!s.hecha ? <SinPrueba que="espirometría" ro={f.ro} registrar={() => set({ hecha: true })} /> : <>
        <div className={cn(REJA_CIFRAS, '@3xl:grid-cols-3')}>
          {CAMPOS.map(([k, t, u, mn, mx]) => <CampoNumero key={k} etiqueta={t} unidad={u} decimales min={mn} max={mx} valor={s[k] ?? ''} readOnly={f.ro} onCambiar={(v) => set({ [k]: v === '' ? null : Number(v) })} />)}
          <Seleccion className={LEER_LISTA} etiqueta="Calidad de la prueba" valor={s.calidad} deshabilitada={f.ro} onCambiar={(v) => set({ calidad: v })}
            opciones={[{ valor: '', etiqueta: 'Sin dato' }, ...['A', 'B', 'C', 'D', 'E', 'F'].map((c) => ({ valor: c, etiqueta: c }))]} />
        </div>
        {l && <NotaCampo tono={l[1] === 'info' ? 'ok' : TONO[l[1]]} className="text-sm [&_svg]:mt-0.5">{l[0]}{s.ratio != null && ` · FEV1/FVC ${s.ratio} %`}</NotaCampo>}
        <p className={AYUDA}>FEV1/FVC menor de 70 % es obstructivo; FVC menor de 80 % del predicho, restrictivo; los dos, mixto. La gravedad sale del FEV1 %.</p>
        <CampoArea etiqueta="Observaciones" rows={2} maxLength={500} contador="cerca" claseEntrada={AREA} value={s.obs} readOnly={f.ro}
          placeholder={f.ro ? undefined : 'Broncodilatador, colaboración del paciente, tabaquismo…'} onChange={(e) => set({ obs: e.target.value })} />
      </>}
      <Adjuntos d={d} categoria="espirometria" ro={f.ro} aplicar={aplicar} />
    </Seccion>
  );
}
