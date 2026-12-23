import { useState } from 'react';
import { PARENTESCOS_NOM, TIPOS_FORMACION, dependienteSchema, formacionSchema, nombreDe, type FichaEmpleado } from '@ecovita/shared';
import { Apilado, Boton, BotonIcono, confirmar, Icono, toast } from '@/kit';
import { Casilla } from '@/components/ecognia/Chips';
import { guardarDependiente, guardarFormacion, quitarFila } from '../api';
import { APOYO, CAMPOS, TITULO } from '../clases';
import { dia } from '../textos';
import { Campo } from './FormDatos';
import { Insignia } from '@/components/ecognia/Insignias';

/**
 * Familia y formación (nom-1): dependientes con parentesco (los adicionales del SFS se descuentan en nom-3) y el nivel
 * académico con la habilitación del personal de salud (exequátur, colegiatura, certificaciones) y su vencimiento.
 */
type Dep = FichaEmpleado['dependientes'][number];
type For = FichaEmpleado['formacion'][number];
const DEP0 = { nombre: '', parentesco: 'hijo', nacimiento: '', documento: '', adicional_sfs: false };
const FOR0 = { tipo: 'academico', descripcion: '', institucion: '', numero: '', fecha: '', vence: '' };
const LI = 'flex min-w-0 flex-wrap items-center justify-between gap-2 border-b border-dashed border-border py-2 last:border-b-0';

async function hacer(p: Promise<{ mensaje: string }>, listo: () => void) {
  try { toast('ok', (await p).mensaje); listo(); } catch (e) { toast('error', (e as Error).message); }
}
const ERROR = 'ck-tag ck-tag--danger m-0 self-start';

async function quitar(tipo: 'dependiente' | 'formacion', id: number, nombre: string) {
  if (!(await confirmar({ title: `¿Quitar «${nombre}»?`, icon: 'warning', confirmButtonText: 'Quitar' })).isConfirmed) return;
  await hacer(quitarFila(tipo, id), () => undefined);
}

export function Familia({ f, editar }: { f: FichaEmpleado; editar: boolean }) {
  const [dep, setDep] = useState<(typeof DEP0 & { id?: number }) | null>(null);
  const [form, setForm] = useState<(typeof FOR0 & { id?: number }) | null>(null);
  const [err, setErr] = useState('');
  const e = f.datos.id;
  // hon-4c2b (ESP-hon4c2-006): un formulario a la vez, para que haya una sola acción principal
  const abrirDep = (d: typeof DEP0 & { id?: number }) => { setForm(null); setErr(''); setDep(d); };
  const abrirFor = (x: typeof FOR0 & { id?: number }) => { setDep(null); setErr(''); setForm(x); };
  const editarDep = (d: Dep) => abrirDep({ ...d, nacimiento: d.nacimiento ?? '' });
  const editarFor = (x: For) => abrirFor({ ...x, fecha: x.fecha ?? '', vence: x.vence ?? '' });
  // hon-4c2b (BTN-hon4c2-005): se valida con el esquema de shared antes de enviar y el aviso sale junto al formulario
  const enviarDep = () => {
    const r = dependienteSchema.safeParse({ ...dep, empleado_id: e });
    if (!r.success) return setErr(r.error.issues[0]!.message);
    void hacer(guardarDependiente(r.data), () => setDep(null));
  };
  const enviarFor = () => {
    const r = formacionSchema.safeParse({ ...form, empleado_id: e });
    if (!r.success) return setErr(r.error.issues[0]!.message);
    void hacer(guardarFormacion(r.data), () => setForm(null));
  };
  const hoy = new Date().toLocaleDateString('en-CA');
  return (
    <Apilado>
      <section className="flex flex-col gap-2" aria-label="Dependientes">
        <div className="flex flex-wrap items-center justify-between gap-2"><h3 className={TITULO}><Icono n="users-round" /> Dependientes</h3>
          {editar && !dep && <Boton tamano="sm" icono="plus" onClick={() => abrirDep(DEP0)}>Agregar dependiente</Boton>}</div>
        {dep && <form className="ck-apilado" noValidate onSubmit={(x) => { x.preventDefault(); enviarDep(); }}>
          <div className={CAMPOS}>
            <Campo etiqueta="Nombre completo *"><input className="ck-input" maxLength={120} value={dep.nombre} aria-invalid={!!err || undefined}
              onChange={(x) => { setErr(''); setDep({ ...dep, nombre: x.target.value }); }} /></Campo>
            <Campo etiqueta="Parentesco"><select className="ck-select w-full" value={dep.parentesco} onChange={(x) => setDep({ ...dep, parentesco: x.target.value })}>
              {PARENTESCOS_NOM.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></Campo>
            <Campo etiqueta="Fecha de nacimiento"><input className="ck-input" type="date" value={dep.nacimiento} onChange={(x) => setDep({ ...dep, nacimiento: x.target.value })} /></Campo>
            <Campo etiqueta="Cédula o acta"><input className="ck-input" maxLength={30} value={dep.documento} onChange={(x) => setDep({ ...dep, documento: x.target.value })} /></Campo>
          </div>
          <Casilla checked={dep.adicional_sfs} onCheckedChange={(v) => setDep({ ...dep, adicional_sfs: v === true })} etiqueta="Dependiente adicional del SFS"
            ayuda="Su costo se descuenta al empleado en la nómina." />
          {err && <p className={ERROR} role="alert">{err}</p>}
          <div className="flex flex-wrap gap-2"><Boton type="submit" variante="primary" tamano="sm" icono="save">Guardar</Boton>
            <Boton tamano="sm" onClick={() => setDep(null)}>Cancelar</Boton></div>
        </form>}
        {f.dependientes.length ? <ul className="m-0 list-none p-0">{f.dependientes.map((d) => (
          <li key={d.id} className={LI}><span className="min-w-0"><b>{d.nombre}</b> · {nombreDe(PARENTESCOS_NOM, d.parentesco)}
            {d.nacimiento && <> · {dia(d.nacimiento)}</>}{d.adicional_sfs && <Insignia className="ml-2">Adicional SFS</Insignia>}</span>
            {editar && <span className="flex gap-1"><BotonIcono icono="pencil" etiqueta={`Editar a ${d.nombre}`} onClick={() => editarDep(d)} />
              <BotonIcono icono="trash-2" etiqueta={`Quitar a ${d.nombre}`} onClick={() => void quitar('dependiente', d.id, d.nombre)} /></span>}</li>))}</ul>
          : !dep && <p className={APOYO}>Sin dependientes registrados.</p>}
      </section>
      <section className="flex flex-col gap-2" aria-label="Formación y habilitación">
        <div className="flex flex-wrap items-center justify-between gap-2"><h3 className={TITULO}><Icono n="graduation-cap" /> Formación y habilitación</h3>
          {editar && !form && <Boton tamano="sm" icono="plus" onClick={() => abrirFor(FOR0)}>Agregar</Boton>}</div>
        {form && <form className="ck-apilado" noValidate onSubmit={(x) => { x.preventDefault(); enviarFor(); }}>
          <div className={CAMPOS}>
            <Campo etiqueta="Tipo"><select className="ck-select w-full" value={form.tipo} onChange={(x) => setForm({ ...form, tipo: x.target.value })}>
              {TIPOS_FORMACION.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></Campo>
            <Campo etiqueta="Descripción *"><input className="ck-input" maxLength={200} placeholder="Licenciatura en Enfermería, BLS…" value={form.descripcion}
              aria-invalid={!!err || undefined} onChange={(x) => { setErr(''); setForm({ ...form, descripcion: x.target.value }); }} /></Campo>
            <Campo etiqueta="Institución"><input className="ck-input" maxLength={150} value={form.institucion} onChange={(x) => setForm({ ...form, institucion: x.target.value })} /></Campo>
            <Campo etiqueta="Número"><input className="ck-input" maxLength={60} value={form.numero} onChange={(x) => setForm({ ...form, numero: x.target.value })} /></Campo>
            <Campo etiqueta="Fecha"><input className="ck-input" type="date" value={form.fecha} onChange={(x) => setForm({ ...form, fecha: x.target.value })} /></Campo>
            <Campo etiqueta="Vence"><input className="ck-input" type="date" value={form.vence} onChange={(x) => setForm({ ...form, vence: x.target.value })} /></Campo>
          </div>
          {err && <p className={ERROR} role="alert">{err}</p>}
          <div className="flex flex-wrap gap-2"><Boton type="submit" variante="primary" tamano="sm" icono="save">Guardar</Boton>
            <Boton tamano="sm" onClick={() => setForm(null)}>Cancelar</Boton></div>
        </form>}
        {f.formacion.length ? <ul className="m-0 list-none p-0">{f.formacion.map((x) => (
          <li key={x.id} className={LI}><span className="min-w-0"><b>{x.descripcion}</b> · {nombreDe(TIPOS_FORMACION, x.tipo)}
            {x.institucion && <> · {x.institucion}</>}{x.numero && <> · N.º {x.numero}</>}
            {x.vence && <span className={`ck-tag ml-2 ${x.vence < hoy ? 'ck-tag--danger' : 'ck-tag--ok'}`}>{x.vence < hoy ? 'Venció' : 'Vence'} el {dia(x.vence)}</span>}</span>
            {editar && <span className="flex gap-1"><BotonIcono icono="pencil" etiqueta={`Editar ${x.descripcion}`} onClick={() => editarFor(x)} />
              <BotonIcono icono="trash-2" etiqueta={`Quitar ${x.descripcion}`} onClick={() => void quitar('formacion', x.id, x.descripcion)} /></span>}</li>))}</ul>
          : !form && <p className={APOYO}>Sin títulos ni certificaciones registrados.</p>}
      </section>
    </Apilado>
  );
}
