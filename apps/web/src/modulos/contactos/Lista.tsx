import type { Contacto } from '@ecovita/shared';
import { useNavigate } from 'react-router-dom';
import { Insignia } from '@/components/ecognia/Insignias';
import type { Tono } from '@/components/ecognia/tonos';
import { BotonIcono, Celda, CeldaAcciones, CeldaPrincipal, Codigo, Fila, Icono, Tabla, nf } from '@/kit';
import { cn } from '@/lib/utils';

/** Lista de contactos con la tabla del kit (la de Órdenes, columna «Acciones»). */
const TIPO: Record<Contacto['tipo'], [string, Tono]> = { cliente: ['Cliente', 'ok'], proveedor: ['Proveedor', 'info'], ambos: ['Cliente y proveedor', 'aviso'] };
const ini = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((x) => x[0]).join('').toUpperCase();
const COLS = 'minmax(16rem, 2.3fr) minmax(9rem, 1fr) minmax(10rem, 1.2fr) minmax(10rem, 1.2fr) 7.5rem';
const PEQUENO = 'text-xs text-muted-foreground';

interface Props { items: Contacto[]; editable: boolean; abrir: (c: Contacto) => void; accion: (c: Contacto, a: 'activar' | 'desactivar' | 'eliminar') => void; paginacion?: React.ReactNode }

export function ListaContactos({ items, editable, abrir, accion, paginacion }: Props) {
  const ir = useNavigate();
  return (
    <Tabla etiqueta="Contactos" cols={COLS} cabeceras={['Contacto', 'RNC / cédula', 'Cómo contactarlo', 'Condiciones']} paginacion={paginacion}>
      {items.map((c) => {
        const [tt, tono] = TIPO[c.tipo];
        return (
          <Fila key={c.id} clase={cn(!c.activo && 'opacity-60')} onAbrir={() => abrir(c)}>
            <CeldaPrincipal onAbrir={() => abrir(c)} nombre={c.nombre}
              inicio={<span aria-hidden="true" className="grid size-9 flex-none place-items-center rounded-md bg-linear-to-br from-primary to-primary/70 text-xs font-extrabold text-primary-foreground">{ini(c.nombre)}</span>}
              detalle={<span className="flex flex-wrap items-center gap-1"><Insignia tono={tono}>{tt}</Insignia>{c.nombre_comercial && <small className={PEQUENO}>{c.nombre_comercial}</small>}
                {c.vinculo && <span className="inline-flex items-center gap-1 text-xs text-primary dark:text-primary-claro [&_svg]:size-3"><Icono n="link" /> {c.vinculo}</span>}</span>} />
            <Celda etiqueta="RNC / cédula">{c.rnc ? <Codigo>{c.rnc}</Codigo> : <small className={PEQUENO}>Sin documento</small>}
              <small className={PEQUENO}>{c.persona === 'fisica' ? 'Persona física' : 'Persona jurídica'}</small></Celda>
            <Celda etiqueta="Contacto"><b className="wrap-anywhere">{c.telefono || c.correo || '—'}</b>{c.telefono && c.correo && <small className={cn(PEQUENO, 'wrap-anywhere')}>{c.correo}</small>}
              {c.persona_contacto && <small className={PEQUENO}>{c.persona_contacto}</small>}</Celda>
            <Celda etiqueta="Condiciones">
              <b>{c.dias_credito ? `${c.dias_credito} días de crédito` : 'Contado'}</b>
              <small className={PEQUENO}>{c.tipo_ncf ? `NCF ${c.tipo_ncf}` : 'NCF según el cliente'}{c.limite_credito ? ` · límite ${c.moneda} ${nf(c.limite_credito)}` : ''}{c.articulos || c.ordenes ? ` · ${c.articulos} art. · ${c.ordenes} órd.` : ''}</small></Celda>
            <CeldaAcciones>
              <BotonIcono icono={editable ? 'pencil' : 'eye'} etiqueta={editable ? 'Editar' : 'Ver'} onClick={() => abrir(c)} />
              <BotonIcono icono="file-text" etiqueta="Estado de cuenta" onClick={() => ir(`/contactos/${c.id}/estado`)} />
              {editable && <BotonIcono icono={c.activo ? 'archive' : 'rotate-ccw'} etiqueta={c.activo ? 'Desactivar' : 'Activar'} onClick={() => accion(c, c.activo ? 'desactivar' : 'activar')} />}
              {editable && <BotonIcono icono="trash-2" etiqueta="Eliminar" tono="danger" disabled={!!(c.articulos || c.ordenes)} onClick={() => accion(c, 'eliminar')} />}
            </CeldaAcciones>
          </Fila>);
      })}
    </Tabla>
  );
}
