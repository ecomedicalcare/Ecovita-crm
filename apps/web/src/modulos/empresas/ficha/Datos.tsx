import { Fragment } from 'react';
import type { FichaEmp } from '@ecovita/shared';
import { Icono, fecha } from '@/kit';
import { AVISO, SECCION, SECCION_TITULO } from '../clases';

const tel = (t: string) => <a href={`tel:${t.replace(/[^0-9+]/g, '')}`}>{t}</a>;
const vacio = <span className="text-muted-foreground">—</span>;

/** Pestaña Resumen de la ficha: datos de la empresa, contacto y RR. HH., plantilla y notas. */
export function Datos({ d }: { d: FichaEmp }) {
  const e = d.empresa, hc = e.cantidad_empleados;
  const rrhh = e.contacto_email.split(/[;,\s]+/).filter(Boolean);
  return (
    <section className={SECCION}>
      <h2 className={SECCION_TITULO}><Icono n="contact-round" /> Datos de la empresa</h2>
      <div className="ck-kvgrid">
        <div className="ck-kv"><span>Contacto</span><b>{e.contacto_nombre || vacio}</b></div>
        <div className="ck-kv"><span>Cargo</span><b>{e.contacto_cargo || vacio}</b></div>
        <div className="ck-kv"><span>Teléfono</span><b>{e.telefono ? tel(e.telefono) : vacio}</b></div>
        <div className="ck-kv"><span>Correo</span><b>{e.email ? <a href={`mailto:${e.email}`}>{e.email}</a>
          : <span className={AVISO}><Icono n="mail-x" /> Sin correo — agrégalo para enviarle los reportes</span>}</b></div>
        <div className="ck-kv"><span>Correo de RR. HH.</span><b>{rrhh.length ? rrhh.map((m, i) => <Fragment key={m}>{i > 0 && ', '}<a href={`mailto:${m}`}>{m}</a></Fragment>) : vacio}</b></div>
        <div className="ck-kv"><span>Teléfono del contacto</span><b>{e.contacto_telefono ? tel(e.contacto_telefono) : vacio}</b></div>
        <div className="ck-kv"><span>Plantilla (headcount)</span><b>{hc || vacio}</b></div>
        <div className="ck-kv"><span>Registrada</span><b>{e.creado_en ? fecha(e.creado_en) : vacio}</b></div>
        <div className="ck-kv ck-kv--wide"><span>Dirección</span><b>{e.direccion || vacio}</b></div>
      </div>
      {e.notas && <p className="m-0 flex items-start gap-2 rounded-lg bg-muted/60 p-3 text-sm whitespace-pre-line [&>svg]:mt-0.5 [&>svg]:flex-none [&>svg]:text-muted-foreground">
        <Icono n="sticky-note" /> {e.notas}</p>}
    </section>
  );
}
