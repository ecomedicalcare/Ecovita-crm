import { CLAVES_VITALES, VITALES, edadMenor, evaluarVital, peorTa, revisarVitales, type ClaveVital, type VitalesValores } from '@ecovita/shared';
import { Aviso, NotaCampo } from '@/components/ecognia/Bloques';
import { Boton, CampoNumero, Icono, Rotulo } from '@/kit';
import { cn } from '@/lib/utils';
import { TONO_VITAL } from '../util';
import { BloqueNota } from './Bloque';

/**
 * Signos vitales: se interpretan al escribir con los rangos de adultos, muestran la referencia y lo
 * de la nota anterior; «Valores normales» solo rellena vacíos y «Pasar a Objetivo» escribe la línea.
 */
export type TextoVitales = Partial<Record<ClaveVital, string>>;
const UNI: Partial<Record<ClaveVital, string>> = { fc: ' lpm', fr: ' rpm', temperatura: ' °C', spo2: '%', peso: ' kg', glucemia: ' mg/dL', dolor_eva: '/10' };
const ICONO: Partial<Record<ClaveVital, string>> = { fc: 'activity', fr: 'wind', temperatura: 'thermometer', spo2: 'droplet', peso: 'scale', glucemia: 'test-tube', dolor_eva: 'gauge' };
const num = (x?: string) => (x ? Number(x) : null);
const minus = (t: string) => (/^[A-ZÁÉÍÓÚ]{2,}/.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1));

/** La línea «Signos vitales: …» para el Objetivo (neVitAObjetivo). */
export function lineaVitales(v: TextoVitales): string {
  const p: string[] = [];
  if (v.ta_sistolica && v.ta_diastolica) { const peor = peorTa(Number(v.ta_sistolica), Number(v.ta_diastolica)); p.push(`TA ${v.ta_sistolica}/${v.ta_diastolica} mmHg${peor && peor.estado !== 'ok' ? ` (${minus(peor.texto)})` : ''}`); }
  for (const k of CLAVES_VITALES) {
    if (k === 'ta_sistolica' || k === 'ta_diastolica' || !v[k]) continue;
    const r = evaluarVital(k, v[k]);
    p.push(`${VITALES[k].corto} ${v[k]}${UNI[k] ?? ''}${r && r.estado !== 'ok' ? ` (${minus(r.texto)})` : ''}`);
  }
  return p.length ? `${p.join(', ')}.` : '';
}

type Campo = [ClaveVital, string];
/** Cuánto cambió frente a la nota anterior: « (↑ 12)»; en la presión, « (↑ 12 / ↓ 4)». */
function cambio(campos: Campo[], v: TextoVitales, a: VitalesValores | null): string {
  const p = campos.map(([k]) => (a?.[k] == null || !v[k] ? null : Math.round((Number(v[k]) - Number(a[k])) * 10) / 10));
  if (p.some((x) => x == null) || p.every((x) => x === 0)) return '';
  return ` (${p.map((x) => (x === 0 ? '=' : `${x! > 0 ? '↑' : '↓'}\u00a0${Math.abs(x!)}`)).join('\u00a0/\u00a0')})`;
}
/** Los nueve signos en ocho casillas: la presión va junta. */
const CASILLAS: [string, string, Campo[]][] = [
  ['Presión arterial', 'heart-pulse', [['ta_sistolica', 'TA sistólica'], ['ta_diastolica', 'TA diastólica']]],
  ...(CLAVES_VITALES.filter((k) => !k.startsWith('ta_')).map((k): [string, string, Campo[]] => [VITALES[k].label, ICONO[k] ?? 'activity', [[k, VITALES[k].label]]])),
];

export function Vitales({ n, v, set, anterior, normales, aObjetivo, edad }: { n: number; edad: string; v: TextoVitales; set: (k: ClaveVital, x: string) => void; anterior: VitalesValores | null; normales: () => void; aObjetivo: () => void }) {
  const malos = revisarVitales(v), llenos = CASILLAS.filter(([, , cs]) => cs.some(([k]) => v[k])).length;
  const raros = CASILLAS.filter(([, , cs]) => { const r = cs.length > 1 ? peorTa(num(v.ta_sistolica), num(v.ta_diastolica)) : evaluarVital(cs[0]![0], v[cs[0]![0]]); return r && r.estado !== 'ok'; }).length;
  return (
    <BloqueNota id="vitales" n={n} icono="heart-pulse" titulo="Signos vitales" hint="Rangos de referencia para adultos; el criterio del médico prevalece." extra={<>
      <Boton variante="ghost" tamano="sm" icono="activity" title="Rellena solo los campos vacíos: úsalo únicamente si los mediste y son normales" onClick={normales}>Valores normales</Boton>
      <Boton variante="ghost" tamano="sm" icono="arrow-down" title="Escribe los signos vitales en la sección Objetivo" onClick={aObjetivo}>Pasar a Objetivo</Boton></>}>
      {edadMenor(edad) && <Aviso tono="aviso">Paciente de {edad}: los rangos y avisos son de adulto y no aplican a su edad.</Aviso>}
      <p className="m-0 text-sm text-muted-foreground tabular-nums">{llenos} de {CASILLAS.length} registrados{raros > 0 && <> · <b className="font-semibold text-foreground">{raros} fuera de lo normal</b></>}</p>
      <div className="grid min-w-0 grid-cols-1 gap-4 @2xs:grid-cols-2 @3xl:grid-cols-4">
        {CASILLAS.map(([t, ico, campos]) => {
          // Lo imposible no se interpreta: 380 °C no es «Fiebre alta»
          const mal = campos.some(([k]) => malos.some((m) => m.campo === k)), ult = campos[campos.length - 1]![0];
          const r = mal ? null : campos.length > 1 ? peorTa(num(v.ta_sistolica), num(v.ta_diastolica)) : evaluarVital(ult, v[ult]);
          const antes = campos.map(([k]) => anterior?.[k]).filter((x) => x != null).join('/'), ref = campos.map(([k]) => VITALES[k].ref).filter((x) => x !== '—').join(' / ');
          return (
            <div key={t} className={cn('grid min-w-0 grid-cols-1 content-start gap-2', campos.length > 1 && '@2xs:col-span-2 @3xl:col-span-1')} role={campos.length > 1 ? 'group' : undefined} aria-label={campos.length > 1 ? t : undefined}>
              <Rotulo clase="[&>svg]:size-4 [&>svg]:text-muted-foreground"><Icono n={ico} /> {t}</Rotulo>
              <div className="flex min-w-0 items-start gap-2">
                {campos.map(([k, nombre]) => { const d = VITALES[k], mk = malos.some((m) => m.campo === k); return (
                  <CampoNumero key={k} id={`v_${k}`} className="flex-1" aria-label={nombre} min={d.min} max={d.max} decimales={d.step < 1} unidad={k === ult ? d.unit : undefined} valor={v[k] ?? ''}
                    error={mk ? `De ${d.min} a ${d.max}` : undefined} onCambiar={(x) => set(k, x)} />); })}
              </div>
              <div className="grid min-h-9 content-start gap-1">
                <div aria-live="polite">{r && <NotaCampo tono={TONO_VITAL[r.estado]}>{r.texto}</NotaCampo>}</div>
                <span className="text-xs text-muted-foreground tabular-nums">{[ref && `Ref. ${ref}`, antes && `Antes ${antes}${mal ? '' : cambio(campos, v, anterior)}`].filter(Boolean).join(' · ')}</span>
              </div>
            </div>);
        })}
      </div>
    </BloqueNota>
  );
}
