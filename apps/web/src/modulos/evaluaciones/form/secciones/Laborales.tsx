import { useState } from 'react';
import { RIESGOS_LAB, type LaboralesEval, type PuestoEval } from '@ecovita/shared';
import { Boton, Campo, CampoArea, Estados, Icono, Rotulo } from '@/kit';
import { Chip } from '@/components/ecognia/Chips';
import { APOYO } from '../../clases';
import { Bloque } from '../../historia/Bloque';
import { AREA, FICHA, LEER, REJA3, RENGLON_FILA, RENGLON_T } from '../clases';
import { SI_NO } from '../Prueba';
import { Seccion } from '../Seccion';
import type { Fe } from '../useFormEval';

/**
 * Sección «Antecedentes laborales» (nueva, evaluacion-2a bis): puestos anteriores (puesto, empresa, años y exposiciones a
 * riesgo, que luego cruza el motor de hallazgos con la audiometría y la espirometría) y accidentes de trabajo.
 * «Primer empleo» marca que no hay puestos anteriores.
 */
export function Laborales({ f }: { f: Fe }) {
  const l = f.ex.laborales, [nuevo, setNuevo] = useState(-1), [acc, setAcc] = useState(false);
  const set = (x: Partial<LaboralesEval>) => f.ponerEx('laborales', { ...l, ...x });
  const setP = (i: number, x: Partial<PuestoEval>) => set({ puestos: l.puestos.map((p, j) => (j === i ? { ...p, ...x } : p)), primer_empleo: false });
  const riesgo = (i: number, r: string) => { const p = l.puestos[i]!; setP(i, { riesgos: p.riesgos.includes(r) ? p.riesgos.filter((x) => x !== r) : [...p.riesgos, r] }); };
  return (
    <Seccion id="laborales" f={f}>
      <Bloque titulo="Puestos anteriores" icono="briefcase" extra={!l.puestos.length && <Chip icono="sparkles" className={`${LEER} pointer-coarse:h-12`} seleccionado={l.primer_empleo} disabled={f.ro}
        onClick={() => set({ primer_empleo: !l.primer_empleo })}>Primer empleo</Chip>}>
        <div className="grid min-w-0 grid-cols-1 justify-items-start gap-4 *:w-full">
          {l.puestos.map((p, i) => (
            <div className={FICHA} key={i} role="group" aria-label={`Puesto ${i + 1}`}>
              <div className={REJA3}>
                <Campo etiqueta="Puesto" maxLength={160} placeholder={f.ro ? undefined : 'Ej. operador de montacargas'} value={p.puesto} readOnly={f.ro}
                  error={f.errorDe(`puesto.${i}`)} autoFocus={nuevo === i} onChange={(e) => setP(i, { puesto: e.target.value })} />
                <Campo etiqueta="Empresa" maxLength={160} value={p.empresa} readOnly={f.ro} onChange={(e) => setP(i, { empresa: e.target.value })} />
                <Campo etiqueta="Años en el puesto" maxLength={10} inputMode="decimal" value={p.anios} readOnly={f.ro} onChange={(e) => setP(i, { anios: e.target.value })} />
              </div>
              <div className="grid min-w-0 gap-2"><Rotulo>Exposición a riesgos</Rotulo>
                <div className="flex min-w-0 flex-wrap gap-2" role="group" aria-label="Exposición a riesgos">
                  {RIESGOS_LAB.map(([k, t, ic]) => <Chip key={k} icono={ic} className={`${LEER} pointer-coarse:h-12`} seleccionado={p.riesgos.includes(k)} disabled={f.ro} onClick={() => riesgo(i, k)}>{t}</Chip>)}
                </div></div>
              {!f.ro && <Boton variante="danger-ghost" tamano="sm" icono="trash-2" className="justify-self-start" onClick={() => set({ puestos: l.puestos.filter((_, j) => j !== i) })}>Quitar puesto</Boton>}
            </div>))}
          {f.ro ? !l.puestos.length && !l.primer_empleo && <p className={APOYO}><Icono n="info" /> Sin puestos anteriores registrados.</p>
            : <div><Boton variante="soft" tamano="sm" icono="plus" onClick={() => { setNuevo(l.puestos.length); set({ puestos: [...l.puestos, { puesto: '', empresa: '', anios: '', riesgos: [] }], primer_empleo: false }); }}>Agregar puesto anterior</Boton></div>}
        </div>
      </Bloque>
      <Bloque titulo="Accidentes de trabajo" icono="triangle-alert">
        <div className={RENGLON_FILA}><span className={RENGLON_T}>¿Ha sufrido accidentes en trabajos anteriores?</span>
          <Estados etiqueta="Accidentes de trabajo" opciones={SI_NO} valor={l.accidentes} deshabilitado={f.ro} onCambiar={(x) => { setAcc(x === 'si'); set({ accidentes: x, ...(x === 'no' && { accidentes_desc: '' }) }); }} /></div>
        {l.accidentes === 'si' && <CampoArea rows={2} maxLength={500} contador="cerca" claseEntrada={AREA} aria-label="Detalle de los accidentes" placeholder={f.ro ? undefined : 'Tipo de accidente, año, lesión, días de incapacidad, secuelas…'}
          value={l.accidentes_desc} readOnly={f.ro} autoFocus={acc} onChange={(e) => set({ accidentes_desc: e.target.value })} />}
      </Bloque>
    </Seccion>
  );
}
