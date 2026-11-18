import { ACTIVIDAD_FISICA, ANT_EPI, ANT_FAMILIARES, ANT_HABITOS } from '@ecovita/shared';
import { Boton, Icono, confirmar, toast } from '@/kit';
import { ANT_PERSONALES_VISTA } from '../avance';
import { Seccion, Texto } from '../Seccion';
import type { Fe } from '../useFormEval';

/**
 * Antecedentes con «Sí / Niega» (los dos campos de siempre: el valor y «Negado»), descripción al marcar «Sí» y el atajo
 * «Negar los no marcados». Secciones 3, 5, 6, 7 y 8 del formulario.
 */
type Ant = readonly (readonly [string, string, string])[];

function Item({ f, c, label, ph }: { f: Fe; c: string; label: string; ph: string }) {
  const a = f.ant(c);
  return (
    <div className={`ev-ant${a.si ? ' is-si' : ''}${a.no ? ' is-no' : ''}`}>
      <div className="ev-ant__row"><span className="ev-ant__lbl">{label}</span>
        <div className="ev-tri" role="group" aria-label={label}>
          <button type="button" className="ev-tri__opt ev-tri__opt--si" aria-pressed={a.si} disabled={f.ro} onClick={() => f.ponerAnt(c, 'si', !a.si)}><Icono n="check" /> Sí</button>
          <button type="button" className="ev-tri__opt ev-tri__opt--no" aria-pressed={a.no} disabled={f.ro} onClick={() => f.ponerAnt(c, 'no', !a.no)}><Icono n="x" /> Niega</button>
        </div>
      </div>
      {a.si && <input className="ck-input ev-ant__desc" maxLength={255} placeholder={ph} aria-label={`Detalle de ${label}`} value={f.txt(`${c}_desc`)} readOnly={f.ro}
        autoFocus={!f.txt(`${c}_desc`)} onChange={(e) => f.poner({ [`${c}_desc`]: e.target.value })} />}
    </div>
  );
}

function Grupo({ f, l }: { f: Fe; l: Ant }) {
  return <div className="ev-ants">{l.map(([c, label, ph]) => <Item key={c} f={f} c={c} label={label} ph={ph} />)}</div>;
}
const negar = (f: Fe, l: Ant) => () => {
  const n = f.negarResto(l.map(([c]) => c));
  toast(n ? 'ok' : 'info', n ? `${n} antecedente(s) marcados como negados` : 'No había antecedentes sin marcar');
};
const BotonNegar = ({ f, l }: { f: Fe; l: Ant }) => (f.ro ? null : <Boton variante="ghost" tamano="sm" icono="check-check" onClick={negar(f, l)}>Negar los no marcados</Boton>);

/** «Ninguno»: niega todos los antecedentes personales (si había alguno en «Sí», pregunta antes). */
async function ninguno(f: Fe) {
  const campos = ANT_PERSONALES_VISTA.map(([c]) => c), conSi = campos.filter((c) => f.ant(c).si);
  if (conSi.length && !(await confirmar({ title: '¿Marcar «Ninguno»?', text: `Se quitarán ${conSi.length} antecedente(s) marcados con «Sí» y su detalle.`, icon: 'warning', confirmButtonText: 'Sí, ninguno' })).isConfirmed) return;
  const neg = new Set(String(f.v.ant_negados ?? '').split(',').filter(Boolean));
  const cambio: Record<string, string | boolean> = { ant_otros: '' };
  for (const c of campos) { neg.add(c); cambio[c] = false; cambio[`${c}_desc`] = ''; }
  f.poner({ ...cambio, ant_negados: [...neg].join(',') });
  toast('ok', 'Sin antecedentes personales patológicos');
}

export function Personales({ f }: { f: Fe }) {
  return (
    <Seccion id="personales" f={f} extra={!f.ro && <><Boton variante="ghost" tamano="sm" icono="circle-slash" onClick={() => void ninguno(f)}>Ninguno</Boton><BotonNegar f={f} l={ANT_PERSONALES_VISTA} /></>}>
      <p className="ev-help">Marca <b>Sí</b> (y describe) o <b>Niega</b>. Lo que quede sin marcar se imprime como «sin dato». Cirugías y alergias van en su propia sección.</p>
      <Grupo f={f} l={ANT_PERSONALES_VISTA} />
      <Texto f={f} c="ant_otros" label="Otros antecedentes relevantes" ph="Describa otros antecedentes no listados..." max={500} area />
    </Seccion>
  );
}

export function Familiares({ f }: { f: Fe }) {
  return (
    <Seccion id="familiares" f={f} extra={<BotonNegar f={f} l={ANT_FAMILIARES} />}>
      <Grupo f={f} l={ANT_FAMILIARES} />
      <Texto f={f} c="antfam_otros" label="Otros antecedentes familiares" ph="Otros antecedentes familiares relevantes..." max={500} area />
    </Seccion>
  );
}

export function Medicamentos({ f }: { f: Fe }) {
  return (
    <Seccion id="medicamentos" f={f} extra={!f.ro && <Boton variante="ghost" tamano="sm" icono="circle-slash" onClick={() => f.poner({ medicamentos_actuales: 'Ninguno' })}>Ninguno</Boton>}>
      <Texto f={f} c="medicamentos_actuales" label="Lista de medicamentos (nombre, dosis, frecuencia)" ph="Ej: Metformina 500mg c/12h, Enalapril 10mg c/24h..." max={1000} area rows={3} />
    </Seccion>
  );
}

export function Habitos({ f }: { f: Fe }) {
  const af = f.txt('epi_actividad_fisica');
  return (
    <Seccion id="habitos" f={f} extra={<BotonNegar f={f} l={ANT_HABITOS} />}>
      <Grupo f={f} l={ANT_HABITOS} />
      <div className="ck-field ev-mt"><span className="ck-label">Actividad física</span>
        <div className="ev-chips" role="radiogroup" aria-label="Actividad física">
          {ACTIVIDAD_FISICA.map(([v, l, ic, c]) => (
            <button key={v || 'nada'} type="button" role="radio" aria-checked={af === v} className={`ev-chip${af === v ? ' is-on' : ''}`} style={{ ['--k' as string]: c }}
              disabled={f.ro} onClick={() => f.poner({ epi_actividad_fisica: v })}><Icono n={ic} /> {l}</button>))}
        </div>
      </div>
    </Seccion>
  );
}

export function Epidemiologicos({ f }: { f: Fe }) {
  return (
    <Seccion id="epi" f={f} extra={<BotonNegar f={f} l={ANT_EPI} />}>
      <Grupo f={f} l={ANT_EPI} />
      <Texto f={f} c="epi_observaciones" label="Observaciones epidemiológicas adicionales" ph="Otras observaciones relevantes..." max={500} area />
    </Seccion>
  );
}
