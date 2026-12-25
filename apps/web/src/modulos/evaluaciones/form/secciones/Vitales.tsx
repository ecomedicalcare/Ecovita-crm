import { CampoNumero, Icono, Rotulo } from '@/kit';
import { NotaCampo } from '@/components/ecognia/Bloques';
import { APOYO } from '../../clases';
import { REJA3, TONO } from '../clases';
import type { Sugerencia } from '../Hallazgos';
import { Seccion } from '../Seccion';
import type { Fe } from '../useFormEval';

/**
 * Sección de signos vitales con semáforo en vivo (rangos orientativos de adultos; el médico decide). La antropometría
 * está en Antropo.tsx.
 */
type Nivel = [string, 'ok' | 'warn' | 'danger' | 'info'] | null;
export const n = (f: Fe, c: string) => { const x = parseFloat(f.txt(c).replace(',', '.')); return Number.isFinite(x) && x > 0 ? x : null; };

export function semaforo(f: Fe): Record<string, Nivel> {
  const sis = n(f, 'sv_presion_sistolica'), dia = n(f, 'sv_presion_diastolica'), fc = n(f, 'sv_fc'), fr = n(f, 'sv_fr'), t = n(f, 'sv_temperatura'), o2 = n(f, 'sv_spo2');
  return {
    pa: !sis || !dia ? null : sis >= 180 || dia >= 120 ? ['Crisis hipertensiva', 'danger'] : sis >= 140 || dia >= 90 ? ['Hipertensión grado 2', 'danger']
      : sis >= 130 || dia >= 80 ? ['Hipertensión grado 1', 'warn'] : sis >= 120 ? ['Elevada', 'warn'] : sis < 90 || dia < 60 ? ['Hipotensión', 'info'] : ['Normal', 'ok'],
    fc: !fc ? null : [fc > 100 ? 'Taquicardia' : fc < 60 ? 'Bradicardia' : 'Normal', fc > 120 || fc < 45 ? 'danger' : fc > 100 || fc < 60 ? 'warn' : 'ok'],
    fr: !fr ? null : [fr > 20 ? 'Taquipnea' : fr < 12 ? 'Bradipnea' : 'Normal', fr > 24 || fr < 10 ? 'danger' : fr > 20 || fr < 12 ? 'warn' : 'ok'],
    temp: !t ? null : [t >= 38 ? 'Fiebre' : t >= 37.3 ? 'Febrícula' : t < 35 ? 'Hipotermia' : t < 36 ? 'Baja' : 'Normal', t >= 38 || t < 35 ? 'danger' : t >= 37.3 || t < 36 ? 'warn' : 'ok'],
    spo2: !o2 ? null : [o2 >= 95 ? 'Normal' : o2 >= 90 ? 'Hipoxemia leve' : 'Hipoxemia', o2 >= 95 ? 'ok' : o2 >= 90 ? 'warn' : 'danger'],
  };
}

/** Un signo vital: su campo (dos en la presión) y debajo lo que dice el semáforo, siempre en el mismo lugar. */
function Vital({ f, nivel, ico, label, unidad, campos }: { f: Fe; nivel: Nivel; ico: string; label: string; unidad: string; campos: [string, string, number, number, boolean?][] }) {
  return (
    <div className="grid min-w-0 grid-cols-1 content-start gap-2" role="group" aria-label={label}>
      <Rotulo clase="[&>svg]:size-4 [&>svg]:text-muted-foreground"><Icono n={ico} /> {label}</Rotulo>
      <div className="flex min-w-0 items-start gap-2">
        {campos.map(([c, ph, min, max, dec], i) => <CampoNumero key={c} className="flex-1" min={min} max={max} decimales={dec} unidad={i === campos.length - 1 ? unidad : undefined}
          placeholder={f.ro ? undefined : `Ej. ${ph}`} aria-label={campos.length > 1 ? `${label} ${i ? 'diastólica' : 'sistólica'}` : label} valor={f.txt(c)} readOnly={f.ro} onCambiar={(v) => f.poner({ [c]: v })} />)}
      </div>
      <div className="min-h-4" aria-live="polite">{nivel && <NotaCampo tono={TONO[nivel[1]]} className="[&_svg]:size-3.5">{nivel[0]}</NotaCampo>}</div>
    </div>
  );
}

const SEV_NIVEL = { danger: 'severa', warn: 'moderada', info: 'leve', ok: 'leve' } as const;
/** Lo que el semáforo marca fuera de lo normal, listo para registrarse como hallazgo. */
function sugerenciasSignos(f: Fe, s: Record<string, Nivel>): Sugerencia[] {
  const val: Record<string, string> = { pa: `${f.txt('sv_presion_sistolica')}/${f.txt('sv_presion_diastolica')} mmHg`, fc: `${f.txt('sv_fc')} lpm`,
    fr: `${f.txt('sv_fr')} rpm`, temp: `${f.txt('sv_temperatura')} °C`, spo2: `SpO₂ ${f.txt('sv_spo2')} %` };
  const nom: Record<string, string> = { pa: 'Presión arterial', fc: 'Frecuencia cardíaca', fr: 'Frecuencia respiratoria', temp: 'Temperatura', spo2: 'Saturación' };
  return Object.entries(s).filter(([, x]) => x && x[1] !== 'ok').map(([k, x]) => [`${nom[k]}: ${x![0].toLowerCase()} (${val[k]})`, SEV_NIVEL[x![1]]]);
}

export function Signos({ f }: { f: Fe }) {
  const s = semaforo(f);
  return (
    <Seccion id="signos" f={f} sugerencias={sugerenciasSignos(f, s)}>
      <div className={REJA3}>
        <Vital f={f} nivel={s.pa ?? null} ico="heart-pulse" label="Presión arterial" unidad="mmHg" campos={[['sv_presion_sistolica', '120', 50, 300], ['sv_presion_diastolica', '80', 30, 200]]} />
        <Vital f={f} nivel={s.fc ?? null} ico="activity" label="Frecuencia cardíaca" unidad="lpm" campos={[['sv_fc', '72', 20, 300]]} />
        <Vital f={f} nivel={s.fr ?? null} ico="wind" label="Frecuencia respiratoria" unidad="rpm" campos={[['sv_fr', '16', 5, 60]]} />
        <Vital f={f} nivel={s.temp ?? null} ico="thermometer" label="Temperatura" unidad="°C" campos={[['sv_temperatura', '36.5', 30, 45, true]]} />
        <Vital f={f} nivel={s.spo2 ?? null} ico="droplet" label="Saturación O₂" unidad="%" campos={[['sv_spo2', '98', 50, 100]]} />
      </div>
      <p className={APOYO}><Icono n="info" /> Interpretación orientativa con rangos de referencia para adultos; el criterio del médico prevalece.</p>
    </Seccion>
  );
}
