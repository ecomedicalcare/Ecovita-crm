import { useState } from 'react';
import type { ClienteVenta } from '@ecovita/shared';
import { Alternar, Apilado, Autocompletar, Boton, CajaBusqueda, Campo, Icono, Modal, Seleccion } from '@/kit';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { FOCO } from '@/components/ecognia/tonos';
import { DatoPadron } from '../contactos/DatoPadron';
import { clientes } from '../ventas/api';
import { FINAL, Opcion } from '../ventas/doc/Cliente';
import '../contactos/contactos.css';
import { CamposVendedor, useOpcionesVenta } from '../ventas/doc/Vendedor';

/**
 * Arriba del recibo: el cliente (consumidor final, paciente o empresa con RNC; el padrón de la DGII llena el nombre),
 * contado o crédito, el comprobante (automático según el cliente, o uno elegido) y una nota que sale en la factura.
 */
export interface Cab { cliente: ClienteVenta; condicion: 'contado' | 'credito'; ncf_tipo_id: number; notas: string; /** flu-1 */ medico_id: number; cita_id: number; /** fac-1 */ vendedor_id: number; sucursal_id: number }
const ORIGEN = { contacto: 'Cliente', paciente: 'Paciente', final: 'Consumidor final', padron: 'Padrón DGII' } as const;

function ModalCliente({ valor, onElegir, onCerrar }: { valor: ClienteVenta; onElegir: (c: ClienteVenta) => void; onCerrar: () => void }) {
  const [rnc, setRnc] = useState(valor.tipo === 'final' ? valor.rnc : ''), [nombre, setNombre] = useState(valor.tipo === 'final' && valor.nombre !== FINAL.nombre ? valor.nombre : '');
  return (
    <Modal abierto onCerrar={onCerrar} titulo="Cliente de la venta" subtitulo="Busca un paciente o una empresa, o factura a consumidor final." icono="user-round"
      pie={<><Boton variante="ghost" onClick={onCerrar}>Cancelar</Boton>
        <Boton variante="primary" icono="user-round" onClick={() => onElegir({ ...FINAL, nombre: nombre.trim() || FINAL.nombre, rnc: rnc.trim() })}>Usar consumidor final</Boton></>}>
      <Apilado>
        <CajaBusqueda><Autocompletar<ClienteVenta> type="search" placeholder="Nombre, RNC o cédula" aria-label="Buscar cliente" buscar={clientes} autoFocus
          pintar={(c) => <Opcion nombre={c.nombre} detalle={[ORIGEN[c.tipo], c.rnc, c.telefono].filter(Boolean).join(' · ')} />}
          vacio={() => 'Nadie coincide (tampoco en el padrón): usa consumidor final o créalo en Contactos.'} elegir={(c) => c && onElegir(c)} /></CajaBusqueda>
        <p className="m-0 flex items-center gap-2 text-sm text-muted-foreground before:flex-1 before:border-t before:border-border after:flex-1 after:border-t after:border-border" aria-hidden="true">o consumidor final</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Nombre (opcional)" maxLength={200} value={nombre} placeholder="Consumidor final" onChange={(e) => setNombre(e.target.value)} />
          <div className="grid gap-2"><Campo etiqueta="RNC o cédula (opcional)" maxLength={20} inputMode="numeric" value={rnc} onChange={(e) => setRnc(e.target.value)} />
            <DatoPadron rnc={rnc} onUsar={(x) => setNombre(x.nombre)} /></div>
        </div>
      </Apilado>
    </Modal>
  );
}

export function Cabeza({ cab, tipos, onCambiar }: { cab: Cab; tipos: { id: number; codigo: string; nombre: string }[]; onCambiar: (c: Partial<Cab>) => void }) {
  const [modal, setModal] = useState(false), [nota, setNota] = useState(!!cab.notas), c = cab.cliente, opc = useOpcionesVenta();
  return (
    <div className="grid gap-2 pb-4">
      <button type="button" className={cn('flex w-full cursor-pointer items-center gap-3 rounded-lg border border-border bg-muted px-3 py-2 text-left text-inherit hover:border-primary/40', FOCO)} onClick={() => setModal(true)} aria-label={`Cliente: ${c.nombre}. Cambiar`}>
        <span className="grid size-10 flex-none place-items-center rounded-full bg-primary/15 text-primary" aria-hidden="true"><Icono n={c.tipo === 'paciente' ? 'heart-pulse' : c.tipo === 'final' ? 'user-round' : 'building-2'} /></span>
        <span className="flex min-w-0 flex-1 flex-col"><b className="wrap-anywhere">{c.nombre}</b><small className="text-muted-foreground">{[ORIGEN[c.tipo], c.rnc].filter(Boolean).join(' · ')}</small></span>
        <Icono n="chevron-right" />
      </button>
      <div className="flex flex-wrap items-center gap-2">
        <Alternar etiqueta="Tipo de venta" valor={cab.condicion} onCambiar={(v) => onCambiar({ condicion: v as Cab['condicion'] })}
          opciones={[{ valor: 'contado', etiqueta: 'Contado', icono: 'banknote' }, { valor: 'credito', etiqueta: 'Crédito', icono: 'calendar-clock' }]} />
        <Seleccion aria-label="Comprobante" className="order-3 min-w-0 basis-full" valor={String(cab.ncf_tipo_id)} onCambiar={(x) => onCambiar({ ncf_tipo_id: Number(x) })}
          opciones={[{ valor: '0', etiqueta: 'Comprobante automático' }, ...tipos.map((t) => ({ valor: String(t.id), etiqueta: `${t.codigo} · ${t.nombre}` }))]} />
        <CamposVendedor o={opc} compacto ids="pos" valor={{ vendedor_id: cab.vendedor_id, sucursal_id: cab.sucursal_id }} onCambiar={(x) => onCambiar(x)} />
        {!nota && <Boton variante="ghost" icono="sticky-note" onClick={() => setNota(true)}>Nota</Boton>}
      </div>
      {nota && <Input maxLength={300} value={cab.notas} autoFocus={!cab.notas} placeholder="Nota para el cliente (sale en la factura)" aria-label="Nota"
        onChange={(e) => onCambiar({ notas: e.target.value })} />}
      {modal && <ModalCliente valor={c} onCerrar={() => setModal(false)} onElegir={(x) => { onCambiar({ cliente: x }); setModal(false); }} />}
    </div>
  );
}
