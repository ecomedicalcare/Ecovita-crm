import { CLAVES_VITALES, VITALES, edadMenor, evaluarVital, peorTa, revisarVitales, type ClaveVital, type VitalesValores } from '@ecovita/shared';
import { Aviso } from '@/components/ecognia/Bloques';
import { Icono } from '@/kit';

/**
 * Signos vitales (sec-vitales del CRM): se interpretan al escribir con los rangos de adultos, muestran la referencia y la
 * diferencia contra la nota anterior; «Valores normales» solo rellena vacíos y «Pasar a Objetivo» escribe la línea.
 */
export type TextoVitales = Partial<Record<ClaveVital, string>>;
const UNI: Partial<Record<ClaveVital, string>> = { fc: ' lpm', fr: ' rpm', temperatura: ' °C', spo2: '%', peso: ' kg', glucemia: ' mg/dL', dolor_eva: '/10' };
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

export function Vitales({ v, set, anterior, normales, aObjetivo, soloLectura, edad }: { edad: string; v: TextoVitales; set: (k: ClaveVital, x: string) => void; anterior: VitalesValores | null;
  normales: () => void; aObjetivo: () => void; soloLectura?: boolean }) {
  const malos = revisarVitales(v), llenos = CLAVES_VITALES.filter((k) => v[k]).length, fuera = CLAVES_VITALES.filter((k) => { if (malos.some((m) => m.campo === k)) return true; const r = evaluarVital(k, v[k]); return r && r.estado !== 'ok'; }).length;
  return (
    <article className="ck-card nt-sec" id="sec-vitales">
      <header className="nt-sec__head"><span className="nt-sec__num">2</span>
        <h3 className="nt-sec__t">Signos vitales<small>Se interpretan al escribir (referencia de adultos) y se comparan con la nota anterior</small></h3>
        {!soloLectura && <div className="nt-sec__tools">
          <button type="button" className="nt-tool" title="Rellena SOLO los campos vacíos con valores normales: úsalo únicamente si los midió y son normales" onClick={normales}><Icono n="activity" /> Valores normales</button>
          <button type="button" className="nt-tool" title="Escribe los signos vitales en la sección Objetivo" onClick={aObjetivo}><Icono n="arrow-down" /> Pasar a Objetivo</button>
        </div>}
      </header>
      {edadMenor(edad) && <Aviso tono="aviso">Paciente de {edad}: los rangos y avisos son de adulto y no aplican a su edad.</Aviso>}
      <div className="nt-vitales">
        {CLAVES_VITALES.map((k) => {
          // Lo imposible no se interpreta: 380 °C no es «Fiebre alta»
          const d = VITALES[k], mal = malos.some((m) => m.campo === k), r = mal ? { estado: 'critico', texto: `De ${d.min} a ${d.max}` } : evaluarVital(k, v[k]), prev = anterior?.[k];
          const dif = v[k] && prev != null ? Math.round((Number(v[k]) - prev) * 10) / 10 : null;
          return (
            <div key={k} className={`nt-vital is-${r?.estado ?? 'vacio'}`}>
              <label htmlFor={`v_${k}`}>{d.label}{dif != null && <span className={`nt-trend${dif > 0 ? ' is-up' : dif < 0 ? ' is-down' : ''}`} title={`Nota anterior: ${prev}`}>
                <Icono n={dif === 0 ? 'minus' : dif > 0 ? 'arrow-up' : 'arrow-down'} /> {dif === 0 ? 'igual' : Math.abs(dif)}</span>}</label>
              <div className="nt-vital__fila"><input id={`v_${k}`} type="number" inputMode="decimal" step={d.step} min={d.min} max={d.max} placeholder="—" value={v[k] ?? ''}
                readOnly={soloLectura} aria-invalid={mal || undefined} aria-describedby={`v_${k}_e`} onChange={(e) => set(k, e.target.value)} /><span>{d.unit}</span></div>
              <div className="nt-vital__estado" id={`v_${k}_e`}><b>{r?.texto ?? ' '}</b><small>Ref. {d.ref}</small></div>
            </div>);
        })}
      </div>
      <p className="ck-hint nt-vit-pie"><Icono n="info" /> Rangos de referencia para adultos; en pediatría o condiciones especiales prevalece el criterio clínico.
        {llenos > 0 && ` · ${llenos} de ${CLAVES_VITALES.length} registrados${fuera ? ` · ${fuera} fuera de lo normal` : ''}`}</p>
    </article>
  );
}
