import { RANGOS_EVAL } from '@ecovita/shared';
import { CampoNumero, Icono, Rotulo } from '@/kit';
import { Aviso, NotaCampo } from '@/components/ecognia/Bloques';
import { APOYO } from '../../clases';
import { REJA3, TONO } from '../clases';
import { Seccion } from '../Seccion';
import type { Fe } from '../useFormEval';

/**
 * Sección de signos vitales con semáforo en vivo, con los mismos umbrales que el motor de hallazgos (los de «Umbrales»);
 * lo que está fuera de lo posible no se interpreta. Rangos orientativos de adultos; el médico decide. La antropometría
 * está en Antropo.tsx.
 */
type Nivel = [string, 'ok' | 'warn' | 'danger' | 'info'] | null;
export const n = (f: Fe, c: string) => { const x = parseFloat(String(f.vLeer[c] ?? '').replace(',', '.')); return Number.isFinite(x) && x > 0 ? x : null; };

export function semaforo(f: Fe): Record<string, Nivel> {
  const U = f.umb, en = (u: readonly [number, number]) => sis! >= u[0] || dia! >= u[1];
  const sis = n(f, 'sv_presion_sistolica'), dia = n(f, 'sv_presion_diastolica'), fc = n(f, 'sv_fc'), fr = n(f, 'sv_fr'), t = n(f, 'sv_temperatura'), o2 = n(f, 'sv_spo2');
  return {
    pa: !sis || !dia ? null : en(U.pa_crisis) ? ['Crisis hipertensiva', 'danger'] : en(U.pa_e1) ? ['Hipertensión grado 2', 'danger']
      : en(U.pa_elevada) ? ['Hipertensión grado 1', 'warn'] : sis >= 120 ? ['Elevada', 'warn'] : sis < U.pa_baja[0] || dia < U.pa_baja[1] ? ['Hipotensión', 'info'] : ['Normal', 'ok'],
    fc: !fc ? null : [fc > U.fc_alta ? 'Taquicardia' : fc < U.fc_baja ? 'Bradicardia' : 'Normal', fc > 120 || fc < 45 ? 'danger' : fc > U.fc_alta || fc < U.fc_baja ? 'warn' : 'ok'],
    fr: !fr ? null : [fr > 20 ? 'Taquipnea' : fr < 12 ? 'Bradipnea' : 'Normal', fr > 24 || fr < 10 ? 'danger' : fr > 20 || fr < 12 ? 'warn' : 'ok'],
    temp: !t ? null : [t >= U.temp_fiebre ? 'Fiebre' : t >= 37.3 ? 'Febrícula' : t < 35 ? 'Hipotermia' : t < 36 ? 'Baja' : 'Normal', t >= U.temp_fiebre || t < 35 ? 'danger' : t >= 37.3 || t < 36 ? 'warn' : 'ok'],
    spo2: !o2 ? null : [o2 >= U.spo2_baja ? 'Normal' : o2 >= U.spo2_critica ? 'Hipoxemia leve' : 'Hipoxemia', o2 >= U.spo2_baja ? 'ok' : o2 >= U.spo2_critica ? 'warn' : 'danger'],
  };
}

/** Un signo vital: su campo (dos en la presión) y debajo lo que dice el semáforo, siempre en el mismo lugar. */
function Vital({ f, nivel, ico, label, unidad, campos }: { f: Fe; nivel: Nivel; ico: string; label: string; unidad: string; campos: [string, string, boolean?][] }) {
  return (
    <div className="grid min-w-0 grid-cols-1 content-start gap-2" role="group" aria-label={label}>
      <Rotulo clase="[&>svg]:size-4 [&>svg]:text-muted-foreground"><Icono n={ico} /> {label}</Rotulo>
      <div className="flex min-w-0 items-start gap-2">
        {campos.map(([c, ph, dec], i) => <CampoNumero key={c} className="flex-1" min={RANGOS_EVAL[c]![1]} max={RANGOS_EVAL[c]![2]} decimales={dec} unidad={i === campos.length - 1 ? unidad : undefined}
          placeholder={f.ro ? undefined : `Ej. ${ph}`} aria-label={campos.length > 1 ? `${label} ${i ? 'diastólica' : 'sistólica'}` : label} valor={f.txt(c)} readOnly={f.ro} onCambiar={(v) => f.poner({ [c]: v })} />)}
      </div>
      <div className="min-h-4" aria-live="polite">{nivel && <NotaCampo tono={TONO[nivel[1]]} className="[&_svg]:size-3.5">{nivel[0]}</NotaCampo>}</div>
    </div>
  );
}

/** Los rangos son de adultos: en un menor, «Normal» o «Taquicardia» pueden no serlo. */
export const AvisoMenor = ({ f }: { f: Fe }) => (f.edad != null && f.edad < 18 ? <Aviso tono="aviso">Paciente de {f.edad} año{f.edad === 1 ? '' : 's'}: los rangos y avisos son de adulto y no aplican a su edad.</Aviso> : null);

export function Signos({ f }: { f: Fe }) {
  const s = semaforo(f);
  return (
    <Seccion id="signos" f={f}>
      <AvisoMenor f={f} />
      <div className={REJA3}>
        <Vital f={f} nivel={s.pa ?? null} ico="heart-pulse" label="Presión arterial" unidad="mmHg" campos={[['sv_presion_sistolica', '120'], ['sv_presion_diastolica', '80']]} />
        <Vital f={f} nivel={s.fc ?? null} ico="activity" label="Frecuencia cardíaca" unidad="lpm" campos={[['sv_fc', '72']]} />
        <Vital f={f} nivel={s.fr ?? null} ico="wind" label="Frecuencia respiratoria" unidad="rpm" campos={[['sv_fr', '16']]} />
        <Vital f={f} nivel={s.temp ?? null} ico="thermometer" label="Temperatura" unidad="°C" campos={[['sv_temperatura', '36.5', true]]} />
        <Vital f={f} nivel={s.spo2 ?? null} ico="droplet" label="Saturación O₂" unidad="%" campos={[['sv_spo2', '98']]} />
      </div>
      <p className={APOYO}><Icono n="info" /> Interpretación orientativa con rangos de referencia para adultos; el criterio del médico prevalece.</p>
    </Seccion>
  );
}
