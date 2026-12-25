import type { ReactNode } from 'react';
import type { ClienteVenta } from '@ecovita/shared';
import { Autocompletar, Boton, BotonIcono, CajaBusqueda, Campo, Icono, Tarjeta } from '@/kit';
import { CajaIcono } from '@/components/ecognia/Insignias';
import { DatoPadron } from '../../contactos/DatoPadron';
import '../../contactos/contactos.css';
import * as api from '../api';
import { SUB, TITULO } from '../clases';

/** Cliente de la factura: buscar un contacto o un paciente (por nombre, RNC o cédula) o facturar a consumidor final. */
export const FINAL: ClienteVenta = { tipo: 'final', id: null, nombre: 'Consumidor final', rnc: '', correo: '', telefono: '', tipo_ncf: '', dias_credito: 0 };
const ORIGEN = { contacto: 'Cliente', paciente: 'Paciente', final: 'Sin datos fiscales', padron: 'Padrón DGII' } as const;

export type Atendido = { id: number; nombre: string } | null;
export function Cliente({ valor, onCambiar, atendido = null, onAtendido }: { valor: ClienteVenta | null; onCambiar: (c: ClienteVenta | null) => void; atendido?: Atendido;
  onAtendido?: (a: Atendido) => void }) {
  return (
    <Tarjeta aria-label="Cliente" clase="gap-4">
      <h2 className={TITULO}><Icono n="user-round" /> Cliente</h2>
      {valor ? <>
        <Quien icono={valor.tipo === 'paciente' ? 'heart-pulse' : valor.tipo === 'final' ? 'user-round' : valor.tipo === 'padron' ? 'badge-check' : 'building-2'} nombre={valor.nombre}
          detalle={[ORIGEN[valor.tipo], valor.rnc, valor.correo, valor.dias_credito ? `${valor.dias_credito} días de crédito` : ''].filter(Boolean).join(' · ')}
          quitar={<BotonIcono icono="x" etiqueta="Cambiar el cliente" onClick={() => onCambiar(null)} />} />
        {valor.tipo === 'final' && <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Campo etiqueta="Nombre (opcional)" maxLength={200} value={valor.nombre === FINAL.nombre ? '' : valor.nombre}
            placeholder="Consumidor final" onChange={(e) => onCambiar({ ...valor, nombre: e.target.value || FINAL.nombre })} />
          <div className="grid gap-2"><Campo etiqueta="RNC o cédula (opcional)" maxLength={20} inputMode="numeric" value={valor.rnc}
            placeholder="Para crédito fiscal escribe el RNC" onChange={(e) => onCambiar({ ...valor, rnc: e.target.value })} />
            <DatoPadron rnc={valor.rnc} onUsar={(x) => onCambiar({ ...valor, nombre: x.nombre })} /></div>
        </div>}
        {/* ag-4 / D-A4: factura a una empresa y la cita a nombre del paciente atendido (salud ocupacional) */}
        {onAtendido && ((valor.tipo === 'contacto' && !valor.paciente_id) || valor.tipo === 'padron') && <div>
          {atendido ? <Quien icono="heart-pulse" nombre={atendido.nombre} detalle="Paciente atendido · su cita se crea al emitir"
            quitar={<BotonIcono icono="x" etiqueta="Quitar el paciente atendido" onClick={() => onAtendido(null)} />} />
            : <div className="grid gap-2"><label className="text-xs font-bold tracking-wide" htmlFor="vtAtendido">Paciente atendido (opcional)</label>
              <CajaBusqueda><Autocompletar<ClienteVenta> id="vtAtendido" type="search" placeholder="Buscar el paciente por nombre o cédula" aria-describedby="vtAtendidoAyuda"
                buscar={(q) => api.clientes(q).then((l) => l.filter((c) => c.tipo === 'paciente' || !!c.paciente_id))}
                pintar={(c) => <Opcion nombre={c.nombre} detalle={[c.rnc, c.telefono].filter(Boolean).join(' · ')} />}
                vacio={() => 'Ningún paciente coincide.'} elegir={(c) => { const id = c?.paciente_id ?? (c?.tipo === 'paciente' ? c.id : null); if (c && id) onAtendido({ id, nombre: c.nombre }); }} /></CajaBusqueda>
              <small id="vtAtendidoAyuda" className={SUB}>Si la factura es de una empresa por un estudio de su empleado, elige al empleado: la cita y sus estudios quedan a su nombre.</small></div>}
        </div>}
      </> : <div className="flex flex-wrap items-center gap-2">
        <CajaBusqueda clase="min-w-0 flex-1 basis-56"><Autocompletar<ClienteVenta> type="search" placeholder="Buscar cliente o paciente por nombre, RNC o cédula" aria-label="Buscar cliente" buscar={api.clientes}
          pintar={(c) => <Opcion nombre={c.nombre} detalle={[ORIGEN[c.tipo], c.rnc, c.telefono].filter(Boolean).join(' · ')} />}
          vacio={() => 'Nadie coincide (tampoco en el padrón de la DGII): créalo en Contactos o factura a consumidor final.'} elegir={(c) => c && onCambiar(c)} /></CajaBusqueda>
        <Boton variante="ghost" icono="user-round" onClick={() => onCambiar({ ...FINAL })}>Consumidor final</Boton>
      </div>}
    </Tarjeta>
  );
}

/** El cliente (o el paciente atendido) elegido: ícono, nombre, sus datos y el botón para cambiarlo. */
function Quien({ icono, nombre, detalle, quitar }: { icono: string; nombre: string; detalle: string; quitar: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-4"><CajaIcono icono={icono} tamano="lg" />
      <div className="grid min-w-0 flex-1 basis-48"><b>{nombre}</b><small className={SUB}>{detalle}</small></div>{quitar}</div>
  );
}

/** Una opción de la lista del buscador: nombre y, debajo, sus datos. */
export function Opcion({ nombre, detalle }: { nombre: string; detalle: string }) {
  return <div className="flex min-w-0 flex-1 flex-col"><b className="truncate">{nombre}</b><small className={SUB}>{detalle}</small></div>;
}
