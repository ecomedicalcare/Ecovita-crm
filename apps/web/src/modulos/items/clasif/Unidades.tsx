import { useState } from 'react';
import type { OpcionesItems, UnidadItem } from '@ecovita/shared';
import { Boton, BotonIcono, Campo, Icono, Interruptor, Tarjeta, confirmar, toast } from '@/kit';
import { cn } from '@/lib/utils';
import { ACC, BARRA, FORM_LINEA, RENGLON, SUB } from '../clases';
import { enviar } from '../api';
import { err } from '../util';
import { NOMBRE_CORTO, enfocar } from './Arbol';

/** Unidades del catálogo: definen si un ítem es un producto físico con inventario o un servicio / ítem digital. */
type Ed = Partial<UnidadItem> & { nombre: string; abreviatura: string; es_inventariable: boolean };
const hacer = async (accion: string, d: Record<string, unknown>) => { try { const r = await enviar<{ msg: string }>(accion, d); toast('ok', r.msg); return true; } catch (x) { toast('error', err(x)); return false; } };

export function UnidadesClasif({ op, editar }: { op: OpcionesItems; editar: boolean }) {
  const [u, setU0] = useState<Ed | null>(null), [error, setError] = useState('');
  const setU = (v: Ed | null) => { setError(''); setU0(v); };
  const borrar = async (x: UnidadItem) => {
    if ((await confirmar({ title: `¿Eliminar «${x.nombre}»?`, text: 'Solo se puede si ningún ítem la usa.', icon: 'warning', confirmButtonText: 'Sí, eliminar' })).isConfirmed) await hacer('eliminar_unidad', { id: x.id });
  };
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className={BARRA}><span className={cn(SUB, 'text-sm')}>Define si un ítem es un producto físico con inventario o un servicio / ítem digital.</span>
        {editar && <Boton variante="soft" tamano="sm" icono="plus" onClick={() => setU({ nombre: '', abreviatura: '', es_inventariable: false })}>Nueva</Boton>}</div>
      {u && <Tarjeta como="form" libre clase={FORM_LINEA} onSubmit={(e) => { e.preventDefault(); if (u.nombre.trim().length < 2) { setError(NOMBRE_CORTO); const f = e.currentTarget; requestAnimationFrame(() => enfocar(f)); return; } void hacer('guardar_unidad', { ...u }).then((ok) => ok && setU(null)); }}>
        <Campo className="flex-1 basis-44" maxLength={60} value={u.nombre} onChange={(e) => setU({ ...u, nombre: e.target.value })} placeholder="Nombre (Unidad, Caja, Servicio…)" aria-label="Nombre" error={error || undefined} autoFocus />
        <Campo className="flex-none basis-36" maxLength={12} value={u.abreviatura} onChange={(e) => setU({ ...u, abreviatura: e.target.value })} placeholder="Abreviatura" aria-label="Abreviatura" />
        <Interruptor checked={u.es_inventariable} onChange={(e) => setU({ ...u, es_inventariable: e.target.checked })} etiqueta="Controla stock (producto físico)" />
        <Boton onClick={() => setU(null)}>Cancelar</Boton><Boton type="submit" variante="primary" icono="save">{u.id ? 'Guardar' : 'Crear'}</Boton></Tarjeta>}
      <ul className="m-0 grid list-none gap-2 p-0">{op.unidades.map((x) => (
        <li key={x.id} className={cn(RENGLON, 'flex-wrap text-sm [&>svg]:size-4 [&>svg]:text-muted-foreground', !x.activo && 'opacity-60')}><Icono n={x.es_inventariable ? 'boxes' : 'cloud'} />
          <span className="min-w-0 flex-1"><b>{x.nombre}</b>{x.abreviatura && <small className={SUB}> · {x.abreviatura}</small>}<small className={SUB}> · {x.es_inventariable ? 'producto único (controla stock)' : 'digital / servicio'} · {x.items} ítem(s)</small></span>
          {editar && <span className={ACC}><BotonIcono icono="pencil" etiqueta={`Editar ${x.nombre}`} onClick={() => setU({ ...x })} />
            <BotonIcono icono={x.activo ? 'eye-off' : 'eye'} etiqueta={`${x.activo ? 'Desactivar' : 'Activar'} ${x.nombre}`} onClick={() => void hacer('alternar', { tipo: 'unidad', id: x.id })} />
            <BotonIcono icono="trash-2" etiqueta={`Eliminar ${x.nombre}`} onClick={() => void borrar(x)} /></span>}</li>))}</ul>
    </div>
  );
}
