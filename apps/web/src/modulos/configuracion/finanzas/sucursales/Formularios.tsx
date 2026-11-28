import { useEffect, useState, type ReactNode } from 'react';
import type { DatosSucursales, Sucursal, TipoVendedor, Vendedor } from '@ecovita/shared';
import { Boton, Interruptor, Modal, toast } from '@/kit';
import * as api from '../../api';

/** Formularios de Sucursales y vendedores (fac-1): nueva / editar sucursal, vendedor y tipo de vendedor. */
type Que = 'sucursal' | 'tipo_vendedor' | 'vendedor';

function useForm<T extends object>(inicial: Partial<T> | null, base: (x: Partial<T>) => T) {
  const [f, setF] = useState<T | null>(null), [ocupado, setOcupado] = useState(false);
  useEffect(() => { setF(inicial ? base(inicial) : null); }, [inicial]); // eslint-disable-line react-hooks/exhaustive-deps
  const poner = <K extends keyof T>(k: K, v: T[K]) => setF((x) => (x ? { ...x, [k]: v } : x));
  const guardar = async (que: Que, listo: () => void) => {
    if (!f) return;
    setOcupado(true);
    try { toast('ok', (await api.guardarSuc(que, f as Record<string, unknown>)).mensaje); listo(); }
    catch (e) { toast('error', (e as Error).message); } finally { setOcupado(false); }
  };
  return { f, poner, guardar, ocupado };
}

function Marco({ titulo, icono, sub, ok, ocupado, onCerrar, onGuardar, children }:
  { titulo: string; icono: string; sub: string; ok: boolean; ocupado: boolean; onCerrar: () => void; onGuardar: () => void; children: ReactNode }) {
  return (
    <Modal abierto onCerrar={onCerrar} titulo={titulo} icono={icono} tamano="lg" subtitulo={sub}
      pie={<><Boton onClick={onCerrar}>Cancelar</Boton><Boton variante="primary" icono="save" ocupado={ocupado} disabled={!ok} onClick={onGuardar}>Guardar</Boton></>}>
      <div className="cfg-hub-grid">{children}</div>
    </Modal>);
}

const Campo = ({ l, full, children }: { l: string; full?: boolean; children: ReactNode }) =>
  <label className={`ck-field${full ? ' cfg-full' : ''}`}><span className="ck-lbl">{l}</span>{children}</label>;

export function FormSucursal({ inicial, d, onCerrar, onGuardado }: { inicial: Partial<Sucursal> | null; d: DatosSucursales; onCerrar: () => void; onGuardado: () => void }) {
  const { f, poner, guardar, ocupado } = useForm<Sucursal>(inicial, (x) => ({ id: 0, codigo: '', nombre: '', direccion: '', telefono: '', correo: '', almacen_id: null, almacen: '',
    centro_costo_id: null, centro_costo: '', principal: false, activo: true, facturas: 0, ...x }));
  if (!f) return null;
  const txt = (k: 'codigo' | 'nombre' | 'direccion' | 'telefono' | 'correo', l: string, max: number, full = false, req = false) => (
    <Campo l={`${l}${req ? ' *' : ''}`} full={full}><input className="ck-input" maxLength={max} value={f[k]} onChange={(e) => poner(k, e.target.value)} /></Campo>);
  return (
    <Marco titulo={f.id ? `Editar ${f.nombre}` : 'Nueva sucursal'} icono="building-2" sub="Sus datos salen en el impreso de la factura como «Tienda»." ok={!!f.nombre.trim()}
      ocupado={ocupado} onCerrar={onCerrar} onGuardar={() => void guardar('sucursal', onGuardado)}>
      {txt('nombre', 'Nombre', 120, false, true)}{txt('codigo', 'Código', 20)}{txt('direccion', 'Dirección', 250, true)}{txt('telefono', 'Teléfono', 40)}{txt('correo', 'Correo', 150)}
      <Campo l="Almacén de donde salen sus productos"><select className="ck-select" value={f.almacen_id ?? 0} onChange={(e) => poner('almacen_id', Number(e.target.value) || null)}>
        <option value={0}>Almacén central</option>{d.almacenes.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}</select></Campo>
      <Campo l="Centro de costo"><select className="ck-select" value={f.centro_costo_id ?? 0} onChange={(e) => poner('centro_costo_id', Number(e.target.value) || null)}>
        <option value={0}>Ninguno</option>{d.centros.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}</select></Campo>
      <div className="cfg-full"><Interruptor etiqueta="Sucursal principal (la de quien no tenga otra)" checked={f.principal} onChange={(e) => poner('principal', e.target.checked)} /></div>
    </Marco>);
}

export function FormVendedor({ inicial, d, onCerrar, onGuardado }: { inicial: Partial<Vendedor> | null; d: DatosSucursales; onCerrar: () => void; onGuardado: () => void }) {
  const { f, poner, guardar, ocupado } = useForm<Vendedor>(inicial, (x) => ({ id: 0, usuario_id: null, usuario: '', nombre: '', tipo_id: d.tipos.find((t) => t.activo)?.id ?? null, tipo: '',
    sucursal_id: null, sucursal: '', activo: true, facturas: 0, ...x }));
  if (!f) return null;
  const usados = new Set(d.vendedores.filter((v) => v.id !== f.id && v.usuario_id).map((v) => v.usuario_id));
  return (
    <Marco titulo={f.id ? `Editar ${f.nombre}` : 'Nuevo vendedor'} icono="user-check" sub="Elige el usuario del CRM, o escribe el nombre si no tiene acceso." ok={!!(f.usuario_id || f.nombre.trim())}
      ocupado={ocupado} onCerrar={onCerrar} onGuardar={() => void guardar('vendedor', onGuardado)}>
      <Campo l="Usuario del CRM"><select className="ck-select" value={f.usuario_id ?? 0}
        onChange={(e) => { const id = Number(e.target.value) || null; poner('usuario_id', id); if (id) poner('nombre', d.usuarios.find((u) => u.id === id)?.nombre ?? f.nombre); }}>
        <option value={0}>Sin acceso al CRM</option>{d.usuarios.filter((u) => !usados.has(u.id)).map((u) => <option key={u.id} value={u.id}>{u.nombre}</option>)}</select></Campo>
      <Campo l="Nombre en la factura *"><input className="ck-input" maxLength={120} value={f.nombre} onChange={(e) => poner('nombre', e.target.value)} /></Campo>
      <Campo l="Tipo de vendedor"><select className="ck-select" value={f.tipo_id ?? 0} onChange={(e) => poner('tipo_id', Number(e.target.value) || null)}>
        <option value={0}>Sin tipo</option>{d.tipos.filter((t) => t.activo || t.id === f.tipo_id).map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}</select></Campo>
      <Campo l="Sucursal donde vende"><select className="ck-select" value={f.sucursal_id ?? 0} onChange={(e) => poner('sucursal_id', Number(e.target.value) || null)}>
        <option value={0}>La principal</option>{d.sucursales.filter((s) => s.activo || s.id === f.sucursal_id).map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}</select></Campo>
    </Marco>);
}

export function FormTipo({ inicial, onCerrar, onGuardado }: { inicial: Partial<TipoVendedor> | null; onCerrar: () => void; onGuardado: () => void }) {
  const { f, poner, guardar, ocupado } = useForm<TipoVendedor>(inicial, (x) => ({ id: 0, nombre: '', activo: true, vendedores: 0, ...x }));
  if (!f) return null;
  return (
    <Marco titulo={f.id ? 'Renombrar tipo' : 'Nuevo tipo de vendedor'} icono="tags" sub="Ej.: Cajero, Recepción, Médico, Promotor, Vendedor externo." ok={!!f.nombre.trim()}
      ocupado={ocupado} onCerrar={onCerrar} onGuardar={() => void guardar('tipo_vendedor', onGuardado)}>
      <Campo l="Nombre *" full><input className="ck-input" maxLength={60} value={f.nombre} onChange={(e) => poner('nombre', e.target.value)} /></Campo>
    </Marco>);
}
