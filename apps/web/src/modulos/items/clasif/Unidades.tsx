import { useState } from 'react';
import type { OpcionesItems, UnidadItem } from '@ecovita/shared';
import { Boton, BotonIcono, Icono, Interruptor, confirmar, toast } from '@/kit';
import { enviar } from '../api';
import { err } from '../util';

/** Item Unidad (unidades_* del CRM): define si un ítem es un producto físico con inventario o un servicio / ítem digital. */
type Ed = Partial<UnidadItem> & { nombre: string; abreviatura: string; es_inventariable: boolean };
const hacer = async (accion: string, d: Record<string, unknown>) => { try { const r = await enviar<{ msg: string }>(accion, d); toast('ok', r.msg); return true; } catch (x) { toast('error', err(x)); return false; } };

export function UnidadesClasif({ op, editar }: { op: OpcionesItems; editar: boolean }) {
  const [u, setU] = useState<Ed | null>(null);
  const borrar = async (x: UnidadItem) => {
    if ((await confirmar({ title: `¿Eliminar «${x.nombre}»?`, text: 'Solo se puede si ningún ítem la usa.', icon: 'warning', confirmButtonText: 'Sí, eliminar' })).isConfirmed) await hacer('eliminar_unidad', { id: x.id });
  };
  return (
    <div className="ck-apilado">
      <div className="it-cl__barra"><span className="ck-muted">Define si un ítem es un producto físico con inventario o un servicio / ítem digital.</span>
        {editar && <Boton variante="soft" tamano="sm" icono="plus" onClick={() => setU({ nombre: '', abreviatura: '', es_inventariable: false })}>Nueva</Boton>}</div>
      {u && <form className="ck-card it-cl__form" onSubmit={(e) => { e.preventDefault(); void hacer('guardar_unidad', { ...u }).then((ok) => ok && setU(null)); }}>
        <input className="ck-input" maxLength={60} value={u.nombre} onChange={(e) => setU({ ...u, nombre: e.target.value })} placeholder="Nombre (Unidad, Caja, Servicio…)" aria-label="Nombre" autoFocus />
        <input className="ck-input it-cl__mod" maxLength={12} value={u.abreviatura} onChange={(e) => setU({ ...u, abreviatura: e.target.value })} placeholder="Abreviatura" aria-label="Abreviatura" />
        <Interruptor checked={u.es_inventariable} onChange={(e) => setU({ ...u, es_inventariable: e.target.checked })} etiqueta="Controla stock (producto físico)" />
        <Boton onClick={() => setU(null)}>Cancelar</Boton><Boton type="submit" variante="primary" icono="save">{u.id ? 'Guardar' : 'Crear'}</Boton></form>}
      <ul className="it-unis">{op.unidades.map((x) => (
        <li key={x.id} className={x.activo ? '' : 'is-off'}><Icono n={x.es_inventariable ? 'boxes' : 'cloud'} />
          <span><b>{x.nombre}</b>{x.abreviatura && <small className="ck-muted"> · {x.abreviatura}</small>}<small className="ck-muted"> · {x.es_inventariable ? 'producto único (controla stock)' : 'digital / servicio'} · {x.items} ítem(s)</small></span>
          {editar && <span className="it-arbol__acc"><BotonIcono icono="pencil" etiqueta="Editar" onClick={() => setU({ ...x })} />
            <BotonIcono icono={x.activo ? 'eye-off' : 'eye'} etiqueta={x.activo ? 'Desactivar' : 'Activar'} onClick={() => void hacer('alternar', { tipo: 'unidad', id: x.id })} />
            <BotonIcono icono="trash-2" etiqueta="Eliminar" onClick={() => void borrar(x)} /></span>}</li>))}</ul>
    </div>
  );
}
