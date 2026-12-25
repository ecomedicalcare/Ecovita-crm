import { useState } from 'react';
import type { ProveedorInv } from '@ecovita/shared';
import { Apilado, Boton, BotonAvance, Buscador, Campo, CampoArea, CampoValidado, Cargando, Interruptor, Modal, toast, validar } from '@/kit';
import { Vacio } from '@/components/ecognia/Vacio';
import { cn } from '@/lib/utils';
import { REJILLA_2, SUB } from '../clases';
import { useConsulta } from '@/lib/consulta';
import { CLAVE_PROV, enviar, proveedores } from '../api';
import { err } from '../util';

/**
 * Proveedores (finanzas.contactos, M5): lista con sus artículos y órdenes, y la ficha para crear o editar con RNC, correo y
 * teléfono que se validan mientras se escriben. Es el mismo catálogo que usará Compras de Finanzas.
 */
type F = Omit<ProveedorInv, 'articulos' | 'ordenes'>;
const VACIO: F = { id: 0, nombre: '', nombre_comercial: '', rnc: '', telefono: '', correo: '', direccion: '', persona_contacto: '', dias_credito: 0, notas: '', activo: true };

export function ModalProveedores({ abierto, puede, onCerrar }: { abierto: boolean; puede: boolean; onCerrar: () => void }) {
  const { datos } = useConsulta(CLAVE_PROV, proveedores, { activa: abierto, mantener: true });
  const [f, setF] = useState<F | null>(null), [q, setQ] = useState(''), [errNom, setErrNom] = useState(false);
  const poner = (c: Partial<F>) => setF((x) => (x ? { ...x, ...c } : x));
  const lista = (datos ?? []).filter((p) => !q.trim() || `${p.nombre} ${p.rnc} ${p.nombre_comercial}`.toLowerCase().includes(q.trim().toLowerCase()));
  const guardar = async () => {
    if (!f?.nombre.trim()) { setErrNom(true); throw new Error('nombre'); }
    try { const r = await enviar<{ msg: string }>('guardar_proveedor', { ...f }); toast('ok', r.msg); setF(null); }
    catch (e) { toast('error', err(e, 'No se pudo guardar.')); throw e; }
  };
  return (
    <Modal abierto={abierto} onCerrar={() => { setF(null); onCerrar(); }} tamano="lg" icono="truck" titulo={f ? (f.id ? `Editar ${f.nombre}` : 'Nuevo proveedor') : 'Proveedores'}
      subtitulo={f ? undefined : 'El catálogo que usan las órdenes de compra (y luego Compras de Finanzas).'}
      pie={f ? <><Boton variante="ghost" onClick={() => { setF(null); setErrNom(false); }}>Volver</Boton><BotonAvance icono="save" onClick={guardar} listoTexto="Guardado">Guardar proveedor</BotonAvance></>
        : <>{puede && <Boton variante="primary" icono="plus" onClick={() => setF(VACIO)}>Nuevo proveedor</Boton>}</>}>
      {f ? (
        <div className={REJILLA_2}>
          <Campo className="sm:col-span-full" etiqueta="Nombre o razón social" obligatorio error={errNom ? 'Escribe el nombre del proveedor.' : undefined} maxLength={150} value={f.nombre}
            onChange={(e) => { poner({ nombre: e.target.value }); setErrNom(false); }} data-autofocus />
          <Campo etiqueta="Nombre comercial" ayuda="Opcional" maxLength={150} value={f.nombre_comercial} onChange={(e) => poner({ nombre_comercial: e.target.value })} />
          <CampoValidado id="pvRnc" etiqueta="RNC" valor={f.rnc} onCambio={(v) => poner({ rnc: v.replace(/[^\d-]/g, '').slice(0, 13) })} regla={validar.rnc} modo="numeric" placeholder="1-01-00000-1" />
          <CampoValidado id="pvTel" etiqueta="Teléfono" valor={f.telefono} onCambio={(v) => poner({ telefono: v.slice(0, 40) })} regla={validar.telefono} modo="tel" placeholder="809-000-0000" />
          <CampoValidado id="pvCorreo" etiqueta="Correo" valor={f.correo} onCambio={(v) => poner({ correo: v.slice(0, 150) })} regla={validar.correo} modo="email" placeholder="ventas@proveedor.com" />
          <Campo etiqueta="Persona de contacto" maxLength={120} value={f.persona_contacto} onChange={(e) => poner({ persona_contacto: e.target.value })} />
          <Campo etiqueta="Días de crédito" type="number" min={0} max={365} inputMode="numeric" value={f.dias_credito} onChange={(e) => poner({ dias_credito: Number(e.target.value) || 0 })} />
          <Campo className="sm:col-span-full" etiqueta="Dirección" maxLength={300} value={f.direccion} onChange={(e) => poner({ direccion: e.target.value })} />
          <CampoArea className="sm:col-span-full" etiqueta="Notas" rows={2} maxLength={1000} value={f.notas} onChange={(e) => poner({ notas: e.target.value })} />
          {!!f.id && <Interruptor checked={f.activo} onChange={(e) => poner({ activo: e.target.checked })} etiqueta="Activo (sale al hacer órdenes)" />}
        </div>
      ) : (
        <Apilado>
          <Buscador valor={q} onCambiar={setQ} placeholder="Buscar por nombre o RNC…" etiqueta="Buscar proveedor" clase="flex-none" />
          {!datos ? <Cargando n={2} /> : !lista.length ? (q.trim() ? <Vacio caso="sinResultados" titulo="Ningún proveedor coincide" detalle="Prueba con otro nombre o RNC." onLimpiar={() => setQ('')} />
            : <Vacio icono="truck" titulo="Todavía no hay proveedores" detalle="Se crean aquí o al escribirlos en un artículo." />)
            : <ul className="m-0 grid list-none gap-2 p-0">{lista.map((p) => (
              <li key={p.id} className={cn('flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-border bg-card px-4 py-2', !p.activo && 'opacity-60')}>
                <span className="flex min-w-0 flex-1 basis-56 flex-col"><b>{p.nombre}</b><small className={SUB}>{[p.rnc && `RNC ${p.rnc}`, p.telefono, p.correo].filter(Boolean).join(' · ') || 'Sin datos de contacto'}</small></span>
                <small className={SUB}>{p.articulos} artículo(s) · {p.ordenes} orden(es)</small>
                {puede && <Boton variante="ghost" tamano="sm" icono="pencil" onClick={() => setF(p)}>Editar</Boton>}
              </li>))}</ul>}
        </Apilado>)}
    </Modal>
  );
}
