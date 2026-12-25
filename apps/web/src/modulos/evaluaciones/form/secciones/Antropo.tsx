import type { ReactNode } from 'react';
import { Acordeon, Alternar, CampoNumero, Rotulo } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { TONO, REJA4 } from '../clases';
import type { Sugerencia } from '../Hallazgos';
import { Seccion } from '../Seccion';
import type { Fe } from '../useFormEval';
import { n } from './Vitales';

/**
 * Antropometría e IMC: peso y talla con su unidad, el IMC calculado y la clasificación OMS con su escala. Cada columna
 * tiene las mismas tres filas (nombre y unidad, valor, ayuda), así quedan alineadas en cualquier ancho.
 */
const clasIMC = (imc: number, edad: number | null): [string, 'info' | 'ok' | 'warn' | 'danger'] => {
  if (edad != null && edad > 0 && edad < 18) return imc < 16 ? ['Bajo peso severo', 'info'] : imc < 18.5 ? ['Bajo peso', 'info'] : imc < 25 ? ['Normal', 'ok'] : imc < 30 ? ['Sobrepeso', 'warn'] : ['Obesidad', 'danger'];
  return imc < 18.5 ? ['Bajo peso', 'info'] : imc < 25 ? ['Normal', 'ok'] : imc < 30 ? ['Sobrepeso', 'warn'] : imc < 35 ? ['Obesidad grado I', 'danger'] : imc < 40 ? ['Obesidad grado II', 'danger'] : ['Obesidad grado III', 'danger'];
};
const LBS = 2.20462;

/** Escala del IMC de 12 a 42 con sus cuatro tramos y la marca del paciente. */
const px = (imc: number) => Math.max(0, Math.min(300, (imc - 12) * 10));
function Escala({ imc }: { imc: number | null }) {
  const tramos: [number, number, string][] = [[12, 18.5, 'fill-info'], [18.5, 25, 'fill-ok'], [25, 30, 'fill-aviso'], [30, 42, 'fill-destructive']];
  return (
    <svg viewBox="-6 0 312 36" className="block w-full" aria-hidden="true">
      {tramos.map(([a, b, c]) => <rect key={a} x={px(a) + 1} y="10" width={px(b) - px(a) - 2} height="8" rx="2" className={c} />)}
      {[18.5, 25, 30].map((v) => <text key={v} x={px(v)} y="33" textAnchor="middle" fontSize="11" className="fill-muted-foreground">{v}</text>)}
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

export function Antropo({ f, edad }: { f: Fe; edad: number | null }) {
  const cm = n(f, 'sv_talla'), k = f.unidad === 'lbs' ? LBS : 1, imc = f.imc, ft = f.ex.talla_unidad === 'ft';
  const [cls, tono] = imc ? clasIMC(imc, edad) : ['Sin datos', null];
  const sug: Sugerencia[] = imc && tono !== 'ok' ? [[`IMC ${imc.toFixed(1)}: ${cls.toLowerCase()}`, tono === 'danger' ? 'moderada' : 'leve']] : [];
  const tot = cm ? cm / 2.54 : 0, pies = cm ? Math.floor(tot / 12) : '', pulg = cm ? Math.round((tot - Math.floor(tot / 12) * 12) * 10) / 10 : '';
  const deFt = (p: number, i: number) => f.poner({ sv_talla: p || i ? String(Math.round((p * 12 + i) * 2.54 * 10) / 10) : '' });
  const pesoKg = (Number(f.txt('sv_peso')) || 0) / k;
  return (
    <Seccion id="antropo" f={f} sugerencias={sug}>
      <div className={REJA4}>
        <Columna titulo="Peso" ayuda={pesoKg > 0 ? `= ${f.unidad === 'lbs' ? `${pesoKg.toFixed(1)} kg` : `${(pesoKg * LBS).toFixed(1)} lbs`}` : 'Se guarda en kg'}
          fin={<Alternar etiqueta="Unidad de peso" valor={f.unidad} deshabilitado={f.ro} onCambiar={(u) => f.cambiarUnidad(u as 'kg' | 'lbs')} opciones={[{ valor: 'kg', etiqueta: 'kg' }, { valor: 'lbs', etiqueta: 'lbs' }]} />}>
          <CampoNumero id="ev_peso" aria-label="Peso" unidad={f.unidad} decimales min={1} max={700} placeholder={f.ro ? undefined : f.unidad === 'kg' ? 'Ej. 70' : 'Ej. 154'} valor={f.txt('sv_peso')} readOnly={f.ro} onCambiar={(v) => f.poner({ sv_peso: v })} />
        </Columna>
        <Columna titulo="Talla" ayuda={cm ? (ft ? `= ${cm} cm` : `= ${pies} ft ${pulg} in`) : 'Se guarda en cm'}
          fin={<Alternar etiqueta="Unidad de talla" valor={f.ex.talla_unidad} deshabilitado={f.ro} onCambiar={(u) => f.ponerEx('talla_unidad', u as 'cm' | 'ft')} opciones={[{ valor: 'cm', etiqueta: 'cm' }, { valor: 'ft', etiqueta: 'ft·in' }]} />}>
          {ft ? <><CampoNumero id="ev_talla" aria-label="Pies" unidad="ft" min={1} max={8} placeholder={f.ro ? undefined : 'Ej. 5'} valor={pies} readOnly={f.ro} onCambiar={(v) => deFt(Number(v) || 0, Number(pulg) || 0)} />
            <CampoNumero aria-label="Pulgadas" unidad="in" decimales min={0} max={11.9} placeholder={f.ro ? undefined : 'Ej. 7'} valor={pulg} readOnly={f.ro} onCambiar={(v) => deFt(Number(pies) || 0, Number(v) || 0)} /></>
            : <CampoNumero id="ev_talla" aria-label="Talla" unidad="cm" decimales min={40} max={250} placeholder={f.ro ? undefined : 'Ej. 170'} valor={f.txt('sv_talla')} readOnly={f.ro} onCambiar={(v) => f.poner({ sv_talla: v })} />}
        </Columna>
        <Columna titulo="IMC" fin={<span className="text-xs text-muted-foreground">kg/m²</span>} ayuda="Se calcula con el peso y la talla">
          <b className="text-2xl font-semibold tabular-nums" aria-live="polite">{imc ? imc.toFixed(1) : '—'}</b>
        </Columna>
        <Columna titulo="Clasificación OMS" fin={<Insignia tono={tono ? TONO[tono] : 'neutro'}>{cls}</Insignia>}
          ayuda={cm ? <>Peso saludable: <b className="font-semibold text-foreground">{((cm / 100) ** 2 * 18.5 * k).toFixed(1)} – {((cm / 100) ** 2 * 25 * k).toFixed(1)} {f.unidad}</b></> : 'Con la talla se calcula el peso saludable'}>
          <Escala imc={imc} />
        </Columna>
      </div>
      <Acordeon secciones={[{ id: 'formulas', icono: 'ruler', titulo: 'Fórmulas de referencia', contenido: <div className="grid gap-2 text-sm">
        <p className="m-0"><b className="font-semibold">IMC</b> = peso (kg) / talla (m)². Peso máximo = talla² × 25. Peso mínimo = talla² × 18.5.</p>
        <p className="m-0"><b className="font-semibold">Clasificación OMS (adultos):</b> menos de 18.5 bajo peso; 18.5 a 24.9 normal; 25 a 29.9 sobrepeso; 30 a 34.9 obesidad I; 35 a 39.9 obesidad II; 40 o más obesidad III.</p></div> }]} />
    </Seccion>
  );
}
