import { useState, type ReactNode } from 'react';
import { RANGOS_EVAL, type UmbralesEval } from '@ecovita/shared';
import { Acordeon, Alternar, CampoNumero, Rotulo } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { TONO, REJA4 } from '../clases';
import { Seccion } from '../Seccion';
import type { Fe } from '../useFormEval';
import { AvisoMenor, n } from './Vitales';

/**
 * Antropometría e IMC: peso y talla con su unidad, el IMC calculado y la clasificación OMS con su escala. Cada columna
 * tiene las mismas tres filas (nombre y unidad, valor, ayuda), así quedan alineadas en cualquier ancho.
 */
const clasIMC = (imc: number, U: UmbralesEval): [string, 'info' | 'ok' | 'warn' | 'danger'] =>
  imc < U.imc_bajo ? ['Bajo peso', 'info'] : imc < U.imc_sobrepeso ? ['Normal', 'ok'] : imc < U.imc_obesidad ? ['Sobrepeso', 'warn']
    : imc < U.imc_obesidad2 ? ['Obesidad grado I', 'danger'] : imc < U.imc_obesidad3 ? ['Obesidad grado II', 'danger'] : ['Obesidad grado III', 'danger'];
const LBS = 2.20462;

/** Escala del IMC de 12 a 42 con sus cuatro tramos y la marca del paciente. */
const px = (imc: number) => Math.max(0, Math.min(300, (imc - 12) * 10));
function Escala({ imc, U }: { imc: number | null; U: UmbralesEval }) {
  const c1 = U.imc_bajo, c2 = U.imc_sobrepeso, c3 = U.imc_obesidad;
  const tramos: [number, number, string][] = [[12, c1, 'fill-info'], [c1, c2, 'fill-ok'], [c2, c3, 'fill-aviso'], [c3, 42, 'fill-destructive']];
  return (
    <svg viewBox="-6 0 312 36" className="block w-full" aria-hidden="true">
      {tramos.map(([a, b, c]) => <rect key={a} x={px(a) + 1} y="10" width={px(b) - px(a) - 2} height="8" rx="2" className={c} />)}
      {[c1, c2, c3].map((v) => <text key={v} x={px(v)} y="33" textAnchor="middle" fontSize="11" className="fill-muted-foreground">{v}</text>)}
      {imc && <path d={`M${px(imc) - 6} 0h12l-6 9z`} className="fill-foreground" />}
    </svg>
  );
}

function Columna({ titulo, fin, ayuda, children }: { titulo: string; fin?: ReactNode; ayuda: ReactNode; children: ReactNode }) {
  return (
    <div className="grid min-w-0 grid-cols-1 content-start gap-2" role="group" aria-label={titulo}>
      <div className="flex min-h-9 min-w-0 flex-wrap items-center justify-between gap-2"><Rotulo>{titulo}</Rotulo>{fin}</div>
      <div className="flex min-h-9 min-w-0 items-center gap-2 *:flex-1">{children}</div>
      <p className="m-0 text-xs text-muted-foreground">{ayuda}</p>
    </div>
  );
}

/** cm ↔ pies y pulgadas; se redondea el total antes de separar (182.8 cm es 6 ft 0 in, no 5 ft 12 in). */
const aFt = (cm: number | null) => { if (!cm) return { p: '', i: '' }; const t = Math.round((cm / 2.54) * 10) / 10, p = Math.floor(t / 12); return { p: String(p), i: String(Math.round((t - p * 12) * 10) / 10) }; };
/** Talla en pies y pulgadas: guarda lo escrito mientras se edita, para poder vaciar el campo sin que aparezca un 0. */
function TallaFt({ f, cm }: { f: Fe; cm: number | null }) {
  const [e, setE] = useState<{ cm: string; p: string; i: string } | null>(null);
  const actual = f.txt('sv_talla'), ver = e && e.cm === actual ? e : aFt(cm);
  const poner = (x: { p: string; i: string }) => {
    const n = (Number(x.p) || 0) * 12 + (Number(x.i) || 0), sv = n ? String(Math.round(n * 2.54 * 10) / 10) : '';
    setE({ ...x, cm: sv }); f.poner({ sv_talla: sv });
  };
  return <><CampoNumero id="ev_talla" aria-label="Pies" unidad="ft" min={1} max={8} placeholder={f.ro ? undefined : 'Ej. 5'} valor={ver.p} readOnly={f.ro} onCambiar={(v) => poner({ p: v, i: ver.i })} />
    <CampoNumero aria-label="Pulgadas" unidad="in" decimales min={0} max={11.9} placeholder={f.ro ? undefined : 'Ej. 7'} valor={ver.i} readOnly={f.ro} onCambiar={(v) => poner({ p: ver.p, i: v })} /></>;
}

export function Antropo({ f }: { f: Fe }) {
  const cm = n(f, 'sv_talla'), k = f.unidad === 'lbs' ? LBS : 1, imc = f.imc, ft = f.ex.talla_unidad === 'ft';
  const [cls, tono] = imc ? clasIMC(imc, f.umb) : ['Sin datos', null];
  const enFt = aFt(cm);
  const pesoKg = (n(f, 'sv_peso') ?? 0) / k;
  return (
    <Seccion id="antropo" f={f}>
      <AvisoMenor f={f} />
      <div className={REJA4}>
        <Columna titulo="Peso" ayuda={pesoKg > 0 ? `= ${f.unidad === 'lbs' ? `${pesoKg.toFixed(1)} kg` : `${(pesoKg * LBS).toFixed(1)} lbs`}` : 'Se guarda en kg'}
          fin={<Alternar etiqueta="Unidad de peso" valor={f.unidad} deshabilitado={f.ro} onCambiar={(u) => f.cambiarUnidad(u as 'kg' | 'lbs')} opciones={[{ valor: 'kg', etiqueta: 'kg' }, { valor: 'lbs', etiqueta: 'lbs' }]} />}>
          <CampoNumero id="ev_peso" aria-label="Peso" unidad={f.unidad} decimales min={RANGOS_EVAL.sv_peso![1]} max={Math.floor(RANGOS_EVAL.sv_peso![2] * k)} placeholder={f.ro ? undefined : f.unidad === 'kg' ? 'Ej. 70' : 'Ej. 154'} valor={f.txt('sv_peso')} readOnly={f.ro} onCambiar={(v) => f.poner({ sv_peso: v })} />
        </Columna>
        <Columna titulo="Talla" ayuda={cm ? (ft ? `= ${cm} cm` : `= ${enFt.p} ft ${enFt.i} in`) : 'Se guarda en cm'}
          fin={<Alternar etiqueta="Unidad de talla" valor={f.ex.talla_unidad} deshabilitado={f.ro} onCambiar={(u) => f.ponerEx('talla_unidad', u as 'cm' | 'ft')} opciones={[{ valor: 'cm', etiqueta: 'cm' }, { valor: 'ft', etiqueta: 'ft·in' }]} />}>
          {ft ? <TallaFt f={f} cm={cm} />
            : <CampoNumero id="ev_talla" aria-label="Talla" unidad="cm" decimales min={RANGOS_EVAL.sv_talla![1]} max={RANGOS_EVAL.sv_talla![2]} placeholder={f.ro ? undefined : 'Ej. 170'} valor={f.txt('sv_talla')} readOnly={f.ro} onCambiar={(v) => f.poner({ sv_talla: v })} />}
        </Columna>
        <Columna titulo="IMC" fin={<span className="text-xs text-muted-foreground">kg/m²</span>} ayuda="Se calcula con el peso y la talla">
          <b className="text-2xl font-semibold tabular-nums" aria-live="polite">{imc ? imc.toFixed(1) : '—'}</b>
        </Columna>
        <Columna titulo="Clasificación OMS" fin={<Insignia tono={tono ? TONO[tono] : 'neutro'}>{cls}</Insignia>}
          ayuda={cm ? <>Peso saludable: <b className="font-semibold text-foreground">{((cm / 100) ** 2 * f.umb.imc_bajo * k).toFixed(1)} – {((cm / 100) ** 2 * f.umb.imc_sobrepeso * k).toFixed(1)} {f.unidad}</b></> : 'Con la talla se calcula el peso saludable'}>
          <Escala imc={imc} U={f.umb} />
        </Columna>
      </div>
      <Acordeon secciones={[{ id: 'formulas', icono: 'ruler', titulo: 'Fórmulas de referencia', contenido: <div className="grid gap-2 text-sm">
        <p className="m-0"><b className="font-semibold">IMC</b> = peso (kg) / talla (m)². Peso máximo = talla² × 25. Peso mínimo = talla² × 18.5.</p>
        <p className="m-0"><b className="font-semibold">Clasificación OMS (adultos):</b> menos de 18.5 bajo peso; 18.5 a 24.9 normal; 25 a 29.9 sobrepeso; 30 a 34.9 obesidad I; 35 a 39.9 obesidad II; 40 o más obesidad III.</p></div> }]} />
    </Seccion>
  );
}
