import { useState } from 'react';
import type { ProveedorInv } from '@ecovita/shared';
import { Boton, BotonAvance, CampoValidado, Icono, Interruptor, Modal, toast, validar } from '@/kit';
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
  const [f, setF] = useState<F | null>(null), [q, setQ] = useState('');
  const poner = (c: Partial<F>) => setF((x) => (x ? { ...x, ...c } : x));
  const lista = (datos ?? []).filter((p) => !q.trim() || `${p.nombre} ${p.rnc} ${p.nombre_comercial}`.toLowerCase().includes(q.trim().toLowerCase()));
  const guardar = async () => {
    if (!f?.nombre.trim()) { toast('warn', 'Escribe el nombre del proveedor.'); throw new Error('nombre'); }
    try { const r = await enviar<{ msg: string }>('guardar_proveedor', { ...f }); toast('ok', r.msg); setF(null); }
    catch (e) { toast('error', err(e, 'No se pudo guardar.')); throw e; }
  };
  return (
    <Modal abierto={abierto} onCerrar={() => { setF(null); onCerrar(); }} tamano="lg" acento="#0e7490" icono="truck" titulo={f ? (f.id ? `Editar ${f.nombre}` : 'Nuevo proveedor') : 'Proveedores'}
      subtitulo={f ? undefined : 'El catálogo que usan las órdenes de compra (y luego Compras de Finanzas).'}
      pie={f ? <><Boton onClick={() => setF(null)}>Volver</Boton><BotonAvance icono="save" onClick={guardar} listoTexto="Guardado">Guardar proveedor</BotonAvance></>
        : <>{puede && <Boton variante="primary" icono="plus" onClick={() => setF(VACIO)}>Nuevo proveedor</Boton>}</>}>
      {f ? (
        <div className="iv-prov">
          <div className="ck-field iv-prov__full"><label className="ck-label" htmlFor="pvNom">Nombre o razón social</label>
            <input id="pvNom" className="ck-input" maxLength={150} value={f.nombre} onChange={(e) => poner({ nombre: e.target.value })} data-autofocus /></div>
          <div className="ck-field"><label className="ck-label" htmlFor="pvCom">Nombre comercial <small className="ck-muted">(opcional)</small></label>
            <input id="pvCom" className="ck-input" maxLength={150} value={f.nombre_comercial} onChange={(e) => poner({ nombre_comercial: e.target.value })} /></div>
          <CampoValidado id="pvRnc" etiqueta="RNC" valor={f.rnc} onCambio={(v) => poner({ rnc: v.replace(/[^\d-]/g, '').slice(0, 13) })} regla={validar.rnc} modo="numeric" placeholder="1-01-00000-1" />
          <CampoValidado id="pvTel" etiqueta="Teléfono" valor={f.telefono} onCambio={(v) => poner({ telefono: v.slice(0, 40) })} regla={validar.telefono} modo="tel" placeholder="809-000-0000" />
          <CampoValidado id="pvCorreo" etiqueta="Correo" valor={f.correo} onCambio={(v) => poner({ correo: v.slice(0, 150) })} regla={validar.correo} modo="email" placeholder="ventas@proveedor.com" />
          <div className="ck-field"><label className="ck-label" htmlFor="pvPc">Persona de contacto</label>
            <input id="pvPc" className="ck-input" maxLength={120} value={f.persona_contacto} onChange={(e) => poner({ persona_contacto: e.target.value })} /></div>
          <div className="ck-field"><label className="ck-label" htmlFor="pvDias">Días de crédito</label>
            <input id="pvDias" className="ck-input" type="number" min={0} max={365} value={f.dias_credito} onChange={(e) => poner({ dias_credito: Number(e.target.value) || 0 })} /></div>
          <div className="ck-field iv-prov__full"><label className="ck-label" htmlFor="pvDir">Dirección</label>
            <input id="pvDir" className="ck-input" maxLength={300} value={f.direccion} onChange={(e) => poner({ direccion: e.target.value })} /></div>
          <div className="ck-field iv-prov__full"><label className="ck-label" htmlFor="pvNotas">Notas</label>
            <textarea id="pvNotas" className="ck-input" rows={2} maxLength={1000} value={f.notas} onChange={(e) => poner({ notas: e.target.value })} /></div>
          {!!f.id && <Interruptor checked={f.activo} onChange={(e) => poner({ activo: e.target.checked })} etiqueta="Activo (sale al hacer órdenes)" />}
        </div>
      ) : (
        <div className="ck-apilado">
          <div className="ck-search iv-prov-bus"><Icono n="search" /><input className="ck-input" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por nombre o RNC…" aria-label="Buscar proveedor" /></div>
          {!datos ? <div className="eco-esqueleto" aria-busy="true"><i /><i /></div> : !lista.length ? <p className="iv-txt ck-muted">Todavía no hay proveedores. Se crean aquí o al escribirlos en un artículo.</p>
            : <ul className="iv-provl">{lista.map((p) => (
              <li key={p.id} className={p.activo ? '' : 'is-off'}>
                <span className="iv-provl__t"><b>{p.nombre}</b><small>{[p.rnc && `RNC ${p.rnc}`, p.telefono, p.correo].filter(Boolean).join(' · ') || 'Sin datos de contacto'}</small></span>
                <span className="iv-provl__n"><small>{p.articulos} artículo(s) · {p.ordenes} orden(es)</small></span>
                {puede && <Boton variante="ghost" tamano="sm" icono="pencil" onClick={() => setF(p)}>Editar</Boton>}
              </li>))}</ul>}
        </div>)}
    </Modal>
  );
}
