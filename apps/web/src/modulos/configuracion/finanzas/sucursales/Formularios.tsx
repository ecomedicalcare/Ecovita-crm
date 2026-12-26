import { useEffect, useState, type ReactNode } from 'react';
import type { DatosSucursales, Sucursal, TipoVendedor, Vendedor } from '@ecovita/shared';
import { Boton, Campo, Interruptor, Modal, Seleccion, toast } from '@/kit';
import * as api from '../../api';
import { ANCHO, CAMPOS } from '../../clases';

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

function Marco({ titulo, que, icono, sub, ok, ocupado, onCerrar, onGuardar, children }:
  { titulo: string; que: string; icono: string; sub: string; ok: boolean; ocupado: boolean; onCerrar: () => void; onGuardar: () => void; children: ReactNode }) {
  return (
    <Modal abierto onCerrar={onCerrar} titulo={titulo} icono={icono} tamano="lg" subtitulo={sub}
      pie={<><Boton onClick={onCerrar}>Cancelar</Boton><Boton variante="primary" icono="save" ocupado={ocupado} disabled={!ok} onClick={onGuardar}>Guardar {que}</Boton></>}>
      <div className={CAMPOS}>{children}</div>
    </Modal>);
}

/** Lista de opciones con un «vacío» que vale 0 (= null al guardar). */
const ops = (vacio: string, lista: { id: number; nombre: string }[]) => [{ valor: '0', etiqueta: vacio }, ...lista.map((a) => ({ valor: String(a.id), etiqueta: a.nombre }))];

export function FormSucursal({ inicial, d, onCerrar, onGuardado }: { inicial: Partial<Sucursal> | null; d: DatosSucursales; onCerrar: () => void; onGuardado: () => void }) {
  const { f, poner, guardar, ocupado } = useForm<Sucursal>(inicial, (x) => ({ id: 0, codigo: '', nombre: '', direccion: '', telefono: '', correo: '', almacen_id: null, almacen: '',
    centro_costo_id: null, centro_costo: '', principal: false, activo: true, facturas: 0, ...x }));
  if (!f) return null;
  const txt = (k: 'codigo' | 'nombre' | 'direccion' | 'telefono' | 'correo', l: string, max: number, full = false, req = false) => (
    <Campo etiqueta={l} obligatorio={req} className={full ? ANCHO : undefined} maxLength={max} value={f[k]} onChange={(e) => poner(k, e.target.value)} />);
  return (
    <Marco titulo={f.id ? `Editar ${f.nombre}` : 'Nueva sucursal'} icono="building-2" sub="Sus datos salen en el impreso de la factura como «Tienda»." ok={!!f.nombre.trim()}
      ocupado={ocupado} onCerrar={onCerrar} que="sucursal" onGuardar={() => void guardar('sucursal', onGuardado)}>
      {txt('nombre', 'Nombre', 120, false, true)}{txt('codigo', 'Código', 20)}{txt('direccion', 'Dirección', 250, true)}{txt('telefono', 'Teléfono', 40)}{txt('correo', 'Correo', 150)}
      <Seleccion etiqueta="Almacén de donde salen sus productos" valor={String(f.almacen_id ?? 0)} onCambiar={(v) => poner('almacen_id', Number(v) || null)} opciones={ops('Almacén central', d.almacenes)} />
      <Seleccion etiqueta="Centro de costo" valor={String(f.centro_costo_id ?? 0)} onCambiar={(v) => poner('centro_costo_id', Number(v) || null)} opciones={ops('Ninguno', d.centros)} />
      <div className={ANCHO}><Interruptor etiqueta="Sucursal principal (la de quien no tenga otra)" checked={f.principal} onChange={(e) => poner('principal', e.target.checked)} /></div>
    </Marco>);
}

export function FormVendedor({ inicial, d, onCerrar, onGuardado }: { inicial: Partial<Vendedor> | null; d: DatosSucursales; onCerrar: () => void; onGuardado: () => void }) {
  const { f, poner, guardar, ocupado } = useForm<Vendedor>(inicial, (x) => ({ id: 0, usuario_id: null, usuario: '', nombre: '', tipo_id: d.tipos.find((t) => t.activo)?.id ?? null, tipo: '',
    sucursal_id: null, sucursal: '', activo: true, facturas: 0, ...x }));
  if (!f) return null;
  const usados = new Set(d.vendedores.filter((v) => v.id !== f.id && v.usuario_id).map((v) => v.usuario_id));
  return (
    <Marco titulo={f.id ? `Editar ${f.nombre}` : 'Nuevo vendedor'} icono="user-check" sub="Elige el usuario, o escribe el nombre si no tiene acceso." ok={!!(f.usuario_id || f.nombre.trim())}
      ocupado={ocupado} onCerrar={onCerrar} que="vendedor" onGuardar={() => void guardar('vendedor', onGuardado)}>
      <Seleccion etiqueta="Usuario de acceso" valor={String(f.usuario_id ?? 0)} opciones={ops('Sin acceso', d.usuarios.filter((u) => !usados.has(u.id)))}
        onCambiar={(v) => { const id = Number(v) || null; poner('usuario_id', id); if (id) poner('nombre', d.usuarios.find((u) => u.id === id)?.nombre ?? f.nombre); }} />
      <Campo etiqueta="Nombre en la factura" obligatorio maxLength={120} value={f.nombre} onChange={(e) => poner('nombre', e.target.value)} />
      <Seleccion etiqueta="Tipo de vendedor" valor={String(f.tipo_id ?? 0)} onCambiar={(v) => poner('tipo_id', Number(v) || null)} opciones={ops('Sin tipo', d.tipos.filter((t) => t.activo || t.id === f.tipo_id))} />
      <Seleccion etiqueta="Sucursal donde vende" valor={String(f.sucursal_id ?? 0)} onCambiar={(v) => poner('sucursal_id', Number(v) || null)} opciones={ops('La principal', d.sucursales.filter((s) => s.activo || s.id === f.sucursal_id))} />
    </Marco>);
}

export function FormTipo({ inicial, onCerrar, onGuardado }: { inicial: Partial<TipoVendedor> | null; onCerrar: () => void; onGuardado: () => void }) {
  const { f, poner, guardar, ocupado } = useForm<TipoVendedor>(inicial, (x) => ({ id: 0, nombre: '', activo: true, vendedores: 0, ...x }));
  if (!f) return null;
  return (
    <Marco titulo={f.id ? 'Renombrar tipo' : 'Nuevo tipo de vendedor'} icono="tags" sub="Ej.: Cajero, Recepción, Médico, Promotor, Vendedor externo." ok={!!f.nombre.trim()}
      ocupado={ocupado} onCerrar={onCerrar} que="tipo" onGuardar={() => void guardar('tipo_vendedor', onGuardado)}>
      <Campo etiqueta="Nombre" obligatorio className={ANCHO} maxLength={60} value={f.nombre} onChange={(e) => poner('nombre', e.target.value)} />
    </Marco>);
}
