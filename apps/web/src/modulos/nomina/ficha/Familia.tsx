import { useState } from 'react';
import { PARENTESCOS_NOM, TIPOS_FORMACION, dependienteSchema, formacionSchema, nombreDe, type FichaEmpleado } from '@ecovita/shared';
import { Apilado, Boton, BotonIcono, Campo, CampoControl, confirmar, Icono, toast, Seleccion, useErrores } from '@/kit';
import { Casilla } from '@/components/ecognia/Chips';
import { guardarDependiente, guardarFormacion, quitarFila } from '../api';
import { APOYO, CAMPOS, TITULO } from '../clases';
import { dia } from '../textos';

import { Insignia } from '@/components/ecognia/Insignias';
import { Aviso } from '@/components/ecognia/Bloques';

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

async function quitar(tipo: 'dependiente' | 'formacion', id: number, nombre: string) {
  if (!(await confirmar({ title: `¿Quitar «${nombre}»?`, icon: 'warning', confirmButtonText: 'Quitar de la ficha' })).isConfirmed) return;
  await hacer(quitarFila(tipo, id), () => undefined);
}

export function Familia({ f, editar }: { f: FichaEmpleado; editar: boolean }) {
  const [dep, setDep] = useState<(typeof DEP0 & { id?: number }) | null>(null);
  const [form, setForm] = useState<(typeof FOR0 & { id?: number }) | null>(null);
  const er = useErrores();
  const e = f.datos.id;
  // hon-4c2b (ESP-hon4c2-006): un formulario a la vez, para que haya una sola acción principal
  const abrirDep = (d: typeof DEP0 & { id?: number }) => { setForm(null); er.limpiar(); setDep(d); };
  const abrirFor = (x: typeof FOR0 & { id?: number }) => { setDep(null); er.limpiar(); setForm(x); };
  const editarDep = (d: Dep) => abrirDep({ ...d, nacimiento: d.nacimiento ?? '' });
  const editarFor = (x: For) => abrirFor({ ...x, fecha: x.fecha ?? '', vence: x.vence ?? '' });
  // hon-4c2b (BTN-hon4c2-005): se valida con el esquema de shared antes de enviar y el aviso sale junto al formulario
  const enviarDep = () => {
    const d = er.validar(dependienteSchema.safeParse({ ...dep, empleado_id: e }));
    if (!d) return;
    void hacer(guardarDependiente(d), () => setDep(null));
  };
  const enviarFor = () => {
    const d = er.validar(formacionSchema.safeParse({ ...form, empleado_id: e }));
    if (!d) return;
    void hacer(guardarFormacion(d), () => setForm(null));
  };
  const hoy = new Date().toLocaleDateString('en-CA');
  return (
    <Apilado>
      <section className="flex flex-col gap-2" aria-label="Dependientes">
        <div className="flex flex-wrap items-center justify-between gap-2"><h3 className={TITULO}><Icono n="users-round" /> Dependientes</h3>
          {editar && !dep && <Boton tamano="sm" icono="plus" onClick={() => abrirDep(DEP0)}>Agregar dependiente</Boton>}</div>
        {dep && <Apilado como="form" noValidate onSubmit={(x) => { x.preventDefault(); enviarDep(); }}>
          <div className={CAMPOS}>
            <CampoControl etiqueta="Nombre completo *" {...er.para('nombre')}><Campo maxLength={120} value={dep.nombre}
              onChange={(x) => { setDep({ ...dep, nombre: x.target.value }); }} /></CampoControl>
            <CampoControl etiqueta="Parentesco"><Seleccion valor={dep.parentesco} onCambiar={(v) => setDep({ ...dep, parentesco: v })} opciones={[...PARENTESCOS_NOM.map(([k, n]) => ({ valor: String(k), etiqueta: n }))]} /></CampoControl>
            <CampoControl etiqueta="Fecha de nacimiento"><Campo type="date" value={dep.nacimiento} onChange={(x) => setDep({ ...dep, nacimiento: x.target.value })} /></CampoControl>
            <CampoControl etiqueta="Cédula o acta"><Campo maxLength={30} value={dep.documento} onChange={(x) => setDep({ ...dep, documento: x.target.value })} /></CampoControl>
          </div>
          <Casilla checked={dep.adicional_sfs} onCheckedChange={(v) => setDep({ ...dep, adicional_sfs: v === true })} etiqueta="Dependiente adicional del SFS"
            ayuda="Su costo se descuenta al empleado en la nómina." />
          {er.general(['nombre', 'descripcion']) && <Aviso tono="peligro">{er.general(['nombre', 'descripcion'])}</Aviso>}
          <div className="flex flex-wrap gap-2"><Boton type="submit" variante="primary" tamano="sm" icono="save">Guardar</Boton>
            <Boton tamano="sm" onClick={() => setDep(null)}>Cancelar</Boton></div>
        </Apilado>}
        {f.dependientes.length ? <ul className="m-0 list-none p-0">{f.dependientes.map((d) => (
          <li key={d.id} className={LI}><span className="min-w-0"><b>{d.nombre}</b> · {nombreDe(PARENTESCOS_NOM, d.parentesco)}
            {d.nacimiento && <> · {dia(d.nacimiento)}</>}{d.adicional_sfs && <Insignia className="ml-2">Adicional SFS</Insignia>}</span>
            {editar && <span className="flex gap-2"><BotonIcono icono="pencil" etiqueta={`Editar a ${d.nombre}`} onClick={() => editarDep(d)} />
              <BotonIcono icono="trash-2" etiqueta={`Quitar a ${d.nombre}`} onClick={() => void quitar('dependiente', d.id, d.nombre)} /></span>}</li>))}</ul>
          : !dep && <p className={APOYO}>Sin dependientes registrados.</p>}
      </section>
      <section className="flex flex-col gap-2" aria-label="Formación y habilitación">
        <div className="flex flex-wrap items-center justify-between gap-2"><h3 className={TITULO}><Icono n="graduation-cap" /> Formación y habilitación</h3>
          {editar && !form && <Boton tamano="sm" icono="plus" onClick={() => abrirFor(FOR0)}>Agregar</Boton>}</div>
        {form && <Apilado como="form" noValidate onSubmit={(x) => { x.preventDefault(); enviarFor(); }}>
          <div className={CAMPOS}>
            <CampoControl etiqueta="Tipo"><Seleccion valor={form.tipo} onCambiar={(v) => setForm({ ...form, tipo: v })} opciones={[...TIPOS_FORMACION.map(([k, n]) => ({ valor: String(k), etiqueta: n }))]} /></CampoControl>
            <CampoControl etiqueta="Descripción *" {...er.para('descripcion')}><Campo maxLength={200} placeholder="Licenciatura en Enfermería, BLS…" value={form.descripcion}
              onChange={(x) => { setForm({ ...form, descripcion: x.target.value }); }} /></CampoControl>
            <CampoControl etiqueta="Institución"><Campo maxLength={150} value={form.institucion} onChange={(x) => setForm({ ...form, institucion: x.target.value })} /></CampoControl>
            <CampoControl etiqueta="Número"><Campo maxLength={60} value={form.numero} onChange={(x) => setForm({ ...form, numero: x.target.value })} /></CampoControl>
            <CampoControl etiqueta="Fecha"><Campo type="date" value={form.fecha} onChange={(x) => setForm({ ...form, fecha: x.target.value })} /></CampoControl>
            <CampoControl etiqueta="Vence"><Campo type="date" value={form.vence} onChange={(x) => setForm({ ...form, vence: x.target.value })} /></CampoControl>
          </div>
          {er.general(['nombre', 'descripcion']) && <Aviso tono="peligro">{er.general(['nombre', 'descripcion'])}</Aviso>}
          <div className="flex flex-wrap gap-2"><Boton type="submit" variante="primary" tamano="sm" icono="save">Guardar</Boton>
            <Boton tamano="sm" onClick={() => setForm(null)}>Cancelar</Boton></div>
        </Apilado>}
        {f.formacion.length ? <ul className="m-0 list-none p-0">{f.formacion.map((x) => (
          <li key={x.id} className={LI}><span className="min-w-0"><b>{x.descripcion}</b> · {nombreDe(TIPOS_FORMACION, x.tipo)}
            {x.institucion && <> · {x.institucion}</>}{x.numero && <> · N.º {x.numero}</>}
            {x.vence && <Insignia tono={x.vence < hoy ? 'peligro' : 'ok'} className="ml-2">{x.vence < hoy ? 'Venció' : 'Vence'} el {dia(x.vence)}</Insignia>}</span>
            {editar && <span className="flex gap-2"><BotonIcono icono="pencil" etiqueta={`Editar ${x.descripcion}`} onClick={() => editarFor(x)} />
              <BotonIcono icono="trash-2" etiqueta={`Quitar ${x.descripcion}`} onClick={() => void quitar('formacion', x.id, x.descripcion)} /></span>}</li>))}</ul>
          : !form && <p className={APOYO}>Sin títulos ni certificaciones registrados.</p>}
      </section>
    </Apilado>
  );
}
