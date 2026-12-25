import { APTITUD_EVAL, RESTRICCIONES_EVAL, aptitudSugerida, autoVigentes, type AptitudDet } from '@ecovita/shared';
import { Alternar, Boton, Fecha, Rotulo } from '@/kit';
import { Aviso } from '@/components/ecognia/Bloques';
import { GrupoOpciones, Opcion } from '@/components/ecognia/Chips';
import { Bloque } from '../../historia/Bloque';
import { AYUDA, LEER, OPCIONES } from '../clases';
import { Texto } from '../Seccion';
import type { Fe } from '../useFormEval';

/**
 * Aptitud laboral (evaluacion-2c parte 2, paso 14 del flujo de Carlos): la sugerencia por la severidad de los hallazgos y
 * la decisión del médico en 2 pasos. Paso 1: Apto / Apto con restricciones / Pendiente / No apto. Paso 2 (si no es Apto):
 * temporal o permanente (con fecha de revisión), restricciones de catálogo y recomendaciones de la post-evaluación.
 */
const TONO_SUG = { apto: 'ok', apto_restricciones: 'aviso', pendiente: 'info', no_apto: 'peligro' } as const;
export const CORTO: Record<string, string> = { apto: 'Apto', apto_restricciones: 'Apto con restricciones', pendiente: 'Pendiente', no_apto: 'No apto' };

export function Aptitud({ f }: { f: Fe }) {
  const apt = f.txt('aptitud'), det = f.ex.aptitud_det;
  const sug = aptitudSugerida(autoVigentes(f.auto, f.ex.decisiones), f.ex.hallazgos.filter((h) => h.origen !== 'auto'));
  const paso2 = ['apto_restricciones', 'pendiente', 'no_apto'].includes(apt);
  const ponerDet = (c: Partial<AptitudDet>) => f.ponerEx('aptitud_det', { ...det, ...c });
  const alternar = (k: keyof Pick<AptitudDet, 'restricciones' | 'recomendaciones'>, x: string) =>
    ponerDet({ [k]: det[k].includes(x) ? det[k].filter((y) => y !== x) : [...det[k], x] });
  const usar = () => {
    f.poner({ aptitud: sug.valor });
    if (sug.valor !== 'apto') ponerDet({ tipo: det.tipo || 'temporal', restricciones: [...new Set([...det.restricciones, ...sug.restricciones])] });
  };
  const recs = [...new Set([...f.ex.post.recomendaciones, ...det.recomendaciones])];
  return (
    <Bloque titulo="Aptitud laboral" icono="scale">
      <div className="grid min-w-0 grid-cols-1 gap-4">
        {!f.ro && <Aviso tono={TONO_SUG[sug.valor]} icono="sparkles" titulo={`Sugerido: ${CORTO[sug.valor]}`}
          accion={apt !== sug.valor && <Boton variante="soft" tamano="sm" icono="check" onClick={usar}>Usar sugerencia</Boton>}>
          {sug.motivo}{sug.restricciones.length > 0 && sug.valor !== 'apto' ? ` Restricciones sugeridas: ${sug.restricciones.length}.` : ''} La decisión final es del médico.</Aviso>}
        <div className="grid gap-2"><Rotulo>Decisión del médico</Rotulo>
          <GrupoOpciones etiqueta="Decisión del médico" columnas={2} className={OPCIONES}>
            {[...APTITUD_EVAL, ['', 'Sin conclusión de aptitud'] as const].map(([k, l]) => (
              <Opcion key={k || 'nada'} className={LEER} seleccionado={apt === k} disabled={f.ro} onClick={() => f.poner({ aptitud: k })}>{l}</Opcion>))}
          </GrupoOpciones></div>
        {paso2 && <>
          <div className="flex min-w-0 flex-wrap items-start gap-4">
            <div className="grid justify-items-start gap-2"><Rotulo>{apt === 'pendiente' ? 'Mientras tanto' : 'Tipo de restricción'}</Rotulo>
              <Alternar etiqueta="Tipo de restricción" valor={det.tipo} deshabilitado={f.ro} onCambiar={(x) => ponerDet({ tipo: x as AptitudDet['tipo'], revision: x === 'temporal' ? det.revision : '' })}
                opciones={[{ valor: 'temporal', etiqueta: 'Temporal', icono: 'timer' }, { valor: 'permanente', etiqueta: 'Permanente', icono: 'infinity' }]} /></div>
            {det.tipo === 'temporal' && <Fecha className="w-full @md:w-56" etiqueta="Revisar el" valor={det.revision} deshabilitado={f.ro} placeholder={f.ro ? 'Sin fecha' : undefined} onCambiar={(v) => ponerDet({ revision: v })} />}
          </div>
          <div className="grid gap-2"><Rotulo>Restricciones</Rotulo>
            <GrupoOpciones etiqueta="Restricciones" multiple columnas={2} className={OPCIONES}>
              {RESTRICCIONES_EVAL.map(([k, l]) => <Opcion key={k} multiple className={LEER} seleccionado={det.restricciones.includes(k)} disabled={f.ro}
                detalle={sug.restricciones.includes(k) ? 'Sugerida' : undefined} onClick={() => alternar('restricciones', k)}>{l}</Opcion>)}
            </GrupoOpciones></div>
          {recs.length > 0 && <div className="grid gap-2"><Rotulo>Recomendaciones</Rotulo><p className={AYUDA}>Salen de la post-evaluación; marca las que van en el certificado.</p>
            <GrupoOpciones etiqueta="Recomendaciones" multiple columnas={2} className={OPCIONES}>
              {recs.map((r) => <Opcion key={r} multiple className={LEER} seleccionado={det.recomendaciones.includes(r)} disabled={f.ro} onClick={() => alternar('recomendaciones', r)}>{r}</Opcion>)}
            </GrupoOpciones></div>}
        </>}
        {(paso2 || f.txt('aptitud_restricciones')) && <Texto f={f} c="aptitud_restricciones" label="Otras restricciones, recomendaciones o estudios pendientes" max={1000} area />}
      </div>
    </Bloque>
  );
}
