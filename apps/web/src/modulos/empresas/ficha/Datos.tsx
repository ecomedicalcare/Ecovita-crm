import { Fragment } from 'react';
import type { FichaEmp } from '@ecovita/shared';
import { Icono, fecha } from '@/kit';
import { AVISO, PARES, SECCION, SECCION_TITULO } from '../clases';

const tel = (t: string) => <a className="text-foreground underline-offset-2 hover:underline" href={`tel:${t.replace(/[^0-9+]/g, '')}`}>{t}</a>;
const vacio = <span className="text-muted-foreground">—</span>;

/** Pestaña Resumen de la ficha: datos de la empresa, contacto y RR. HH., plantilla y notas. */
export function Datos({ d }: { d: FichaEmp }) {
  const e = d.empresa, hc = e.cantidad_empleados;
  const rrhh = e.contacto_email.split(/[;,\s]+/).filter(Boolean);
  return (
    <section className={SECCION}>
      <h2 className={SECCION_TITULO}><Icono n="contact-round" /> Datos de la empresa</h2>
      <dl className={PARES}>
        <div><dt>Contacto</dt><dd>{e.contacto_nombre || vacio}</dd></div>
        <div><dt>Cargo</dt><dd>{e.contacto_cargo || vacio}</dd></div>
        <div><dt>Teléfono</dt><dd>{e.telefono ? tel(e.telefono) : vacio}</dd></div>
        <div><dt>Correo</dt><dd>{e.email ? <a href={`mailto:${e.email}`}>{e.email}</a>
          : <span className={AVISO}><Icono n="mail-x" /> Sin correo: agrégalo para enviarle los reportes</span>}</dd></div>
        <div><dt>Correo de RR. HH.</dt><dd>{rrhh.length ? rrhh.map((m, i) => <Fragment key={m}>{i > 0 && ', '}<a href={`mailto:${m}`}>{m}</a></Fragment>) : vacio}</dd></div>
        <div><dt>Teléfono del contacto</dt><dd>{e.contacto_telefono ? tel(e.contacto_telefono) : vacio}</dd></div>
        <div><dt>Empleados en la plantilla</dt><dd>{hc || vacio}</dd></div>
        <div><dt>Registrada</dt><dd>{e.creado_en ? fecha(e.creado_en) : vacio}</dd></div>
        <div className="sm:col-span-2 lg:col-span-3"><dt>Dirección</dt><dd>{e.direccion || vacio}</dd></div>
      </dl>
      {e.notas && <p className="m-0 flex items-start gap-2 rounded-lg bg-muted/60 p-4 text-sm whitespace-pre-line [&>svg]:mt-0.5 [&>svg]:flex-none [&>svg]:text-muted-foreground">
        <Icono n="sticky-note" /> {e.notas}</p>}
    </section>
  );
}
