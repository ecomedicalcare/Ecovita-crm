import { useState } from 'react';
import { ACTIVIDAD_FISICA, ANT_EPI, ANT_FAMILIARES, ANT_HABITOS } from '@ecovita/shared';
import { Boton, Campo, Estados, Rotulo, confirmar, toast } from '@/kit';
import { GrupoOpciones, Opcion } from '@/components/ecognia/Chips';
import { ANT_PERSONALES_VISTA } from '../avance';
import { AYUDA, LEER, RENGLON, RENGLONES, RENGLON_FILA, RENGLON_T } from '../clases';
import { SI_NIEGA } from '../Prueba';
import { Seccion, Texto } from '../Seccion';
import type { Fe } from '../useFormEval';

/**
 * Antecedentes con «Sí / Niega» (los dos campos de siempre: el valor y «Negado»), descripción al marcar «Sí» y el atajo
 * «Negar los no marcados». Secciones 3, 5, 6, 7 y 8 del formulario.
 */
type Ant = readonly (readonly [string, string, string])[];

function Item({ f, c, label, ph }: { f: Fe; c: string; label: string; ph: string }) {
  const a = f.ant(c);
  const v = a.si ? 'si' : a.no ? 'no' : '';
  const [tocado, setTocado] = useState(false); // solo se lleva el foco a quien acaba de marcar «Sí», no al abrir la evaluación
  return (
    <div className={RENGLON}>
      <div className={RENGLON_FILA}><span className={RENGLON_T}>{label}</span>
        <Estados etiqueta={label} opciones={SI_NIEGA} valor={v} deshabilitado={f.ro} onCambiar={(x) => (setTocado(x === 'si'), x ? f.ponerAnt(c, x, true) : v && f.ponerAnt(c, v, false))} /></div>
      {a.si && <Campo maxLength={255} placeholder={f.ro ? undefined : ph} aria-label={`Detalle de ${label}`} value={f.txt(`${c}_desc`)} readOnly={f.ro}
        autoFocus={tocado} onChange={(e) => f.poner({ [`${c}_desc`]: e.target.value })} />}
    </div>
  );
}

function Grupo({ f, l }: { f: Fe; l: Ant }) {
  return <div className={RENGLONES}>{l.map(([c, label, ph]) => <Item key={c} f={f} c={c} label={label} ph={ph} />)}</div>;
}
const negar = (f: Fe, l: Ant) => () => {
  const n = f.negarResto(l.map(([c]) => c));
  toast(n ? 'ok' : 'info', n ? `${n} antecedente(s) marcados como negados` : 'No había antecedentes sin marcar');
};
const BotonNegar = ({ f, l }: { f: Fe; l: Ant }) => (f.ro ? null : <Boton variante="ghost" tamano="sm" icono="check-check" onClick={negar(f, l)}>Negar los no marcados</Boton>);

/** «Ninguno»: niega todos los antecedentes personales (si había alguno en «Sí», pregunta antes). */
async function ninguno(f: Fe) {
  const campos = ANT_PERSONALES_VISTA.map(([c]) => c), conSi = campos.filter((c) => f.ant(c).si), otros = !!f.txt('ant_otros').trim();
  if ((conSi.length || otros) && !(await confirmar({ title: '¿Marcar «Ninguno»?', text: `Se quitará ${[conSi.length && `lo marcado con «Sí» (${conSi.length}) y su detalle`, otros && 'lo escrito en «Otros antecedentes»'].filter(Boolean).join(' y ')}.`, icon: 'warning', confirmButtonText: 'Sí, ninguno' })).isConfirmed) return;
  const neg = new Set(String(f.v.ant_negados ?? '').split(',').filter(Boolean));
  const cambio: Record<string, string | boolean> = { ant_otros: '' };
  for (const c of campos) { neg.add(c); cambio[c] = false; cambio[`${c}_desc`] = ''; }
  f.poner({ ...cambio, ant_negados: [...neg].join(',') });
  toast('ok', 'Sin antecedentes personales patológicos');
}

export function Personales({ f }: { f: Fe }) {
  return (
    <Seccion id="personales" f={f} extra={!f.ro && <><Boton variante="ghost" tamano="sm" icono="circle-slash" onClick={() => void ninguno(f)}>Ninguno</Boton><BotonNegar f={f} l={ANT_PERSONALES_VISTA} /></>}>
      <p className={AYUDA}>Marca <b>Sí</b> (y describe) o <b>Niega</b>. Lo que quede sin marcar se imprime como «sin dato». Cirugías y alergias van en su propia sección.</p>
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
  const nada = async () => {
    const t = f.txt('medicamentos_actuales').trim();
    if (t && t !== 'Ninguno' && !(await confirmar({ title: '¿Marcar «Ninguno»?', text: 'Se quitará la lista de medicamentos escrita.', icon: 'warning', confirmButtonText: 'Sí, ninguno' })).isConfirmed) return;
    f.poner({ medicamentos_actuales: 'Ninguno' });
  };
  return (
    <Seccion id="medicamentos" f={f} extra={!f.ro && <Boton variante="ghost" tamano="sm" icono="circle-slash" onClick={() => void nada()}>Ninguno</Boton>}>
      <Texto f={f} c="medicamentos_actuales" label="Lista de medicamentos (nombre, dosis, frecuencia)" ph="Ej: Metformina 500mg c/12h, Enalapril 10mg c/24h..." max={1000} area rows={3} />
    </Seccion>
  );
}

export function Habitos({ f }: { f: Fe }) {
  const af = f.txt('epi_actividad_fisica');
  return (
    <Seccion id="habitos" f={f} extra={<BotonNegar f={f} l={ANT_HABITOS} />}>
      <Grupo f={f} l={ANT_HABITOS} />
      <div className="grid min-w-0 gap-2"><Rotulo>Actividad física</Rotulo>
        <GrupoOpciones etiqueta="Actividad física" columnas={4} className="xxs:grid-cols-1">
          {ACTIVIDAD_FISICA.map(([v, l, ic]) => <Opcion key={v || 'nada'} icono={ic} className={LEER} seleccionado={af === v} disabled={f.ro} onClick={() => f.poner({ epi_actividad_fisica: v })}>{l}</Opcion>)}
        </GrupoOpciones></div>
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
