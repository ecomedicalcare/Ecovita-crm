import type { Contacto } from '@ecovita/shared';
import { useNavigate } from 'react-router-dom';
import { BotonIcono, Icono, nf } from '@/kit';

/** Lista de contactos con la tabla del kit (.ck-lista + .ck-filas, título «Acciones»). */
const TIPO: Record<Contacto['tipo'], [string, string]> = { cliente: ['Cliente', 'ok'], proveedor: ['Proveedor', 'info'], ambos: ['Cliente y proveedor', 'viol'] };
const ini = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((x) => x[0]).join('').toUpperCase();

interface Props { items: Contacto[]; editable: boolean; abrir: (c: Contacto) => void; accion: (c: Contacto, a: 'activar' | 'desactivar' | 'eliminar') => void }

export function ListaContactos({ items, editable, abrir, accion }: Props) {
  const ir = useNavigate();
  return (
    <div className="ck-filas-cont"><div className="ck-filas is-sinchk ct-filas" role="table" aria-label="Contactos">
      <div className="ck-fila is-cab" role="row"><span role="columnheader">Contacto</span><span role="columnheader">RNC / cédula</span><span role="columnheader">Cómo contactarlo</span>
        <span role="columnheader">Condiciones</span><span role="columnheader" className="ck-fila__acts">Acciones</span></div>
      {items.map((c, i) => {
        const [tt, tono] = TIPO[c.tipo];
        return (
          <div key={c.id} role="row" className={`ck-fila is-click${c.activo ? '' : ' is-off'}`} style={{ ['--i' as string]: Math.min(i, 12) }} onClick={(e) => { if (!(e.target as HTMLElement).closest('button')) abrir(c); }}>
            <div className="ck-fila__main ck-rec"><span className="ck-rec__ico ct-av">{ini(c.nombre)}</span>
              <div className="ck-rec__t"><b className="ck-rec__name">{c.nombre}</b>
                <span className="ck-rec__sub"><span className={`ck-tag ck-tag--${tono}`}>{tt}</span>{c.nombre_comercial && <small>{c.nombre_comercial}</small>}
                  {c.vinculo && <span className="ct-vinc"><Icono n="link" /> {c.vinculo}</span>}</span></div></div>
            <div className="ck-fila__t"><span className="ck-fila__lbl">RNC / cédula</span>{c.rnc ? <span className="ck-code">{c.rnc}</span> : <small>Sin documento</small>}
              <small>{c.persona === 'fisica' ? 'Persona física' : 'Persona jurídica'}</small></div>
            <div className="ck-fila__t"><span className="ck-fila__lbl">Contacto</span><b>{c.telefono || c.correo || '—'}</b>{c.telefono && c.correo && <small>{c.correo}</small>}
              {c.persona_contacto && <small>{c.persona_contacto}</small>}</div>
            <div className="ck-fila__t"><span className="ck-fila__lbl">Condiciones</span>
              <b>{c.dias_credito ? `${c.dias_credito} días de crédito` : 'Contado'}</b>
              <small>{c.tipo_ncf ? `NCF ${c.tipo_ncf}` : 'NCF según el cliente'}{c.limite_credito ? ` · límite ${c.moneda} ${nf(c.limite_credito)}` : ''}{c.articulos || c.ordenes ? ` · ${c.articulos} art. · ${c.ordenes} órd.` : ''}</small></div>
            <div className="ck-fila__acts">
              <BotonIcono icono={editable ? 'pencil' : 'eye'} etiqueta={editable ? 'Editar' : 'Ver'} onClick={() => abrir(c)} />
              <BotonIcono icono="file-text" etiqueta="Estado de cuenta" onClick={() => ir(`/contactos/${c.id}/estado`)} />
              {editable && <BotonIcono icono={c.activo ? 'archive' : 'rotate-ccw'} etiqueta={c.activo ? 'Desactivar' : 'Activar'} onClick={() => accion(c, c.activo ? 'desactivar' : 'activar')} />}
              {editable && <BotonIcono icono="trash-2" etiqueta="Eliminar" tono="danger" disabled={!!(c.articulos || c.ordenes)} onClick={() => accion(c, 'eliminar')} />}
            </div>
          </div>);
      })}
    </div></div>
  );
}
