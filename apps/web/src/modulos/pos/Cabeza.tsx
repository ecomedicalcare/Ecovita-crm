import { useState } from 'react';
import type { ClienteVenta } from '@ecovita/shared';
import { Alternar, Autocompletar, Boton, Icono, Modal } from '@/kit';
import { DatoPadron } from '../contactos/DatoPadron';
import { clientes } from '../ventas/api';
import { FINAL } from '../ventas/doc/Cliente';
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
      <div className="ck-apilado">
        <Autocompletar<ClienteVenta> className="ck-input" placeholder="Nombre, RNC o cédula" aria-label="Buscar cliente" buscar={clientes} autoFocus
          pintar={(c) => <div className="ck-ac__t"><b>{c.nombre}</b><small>{[ORIGEN[c.tipo], c.rnc, c.telefono].filter(Boolean).join(' · ')}</small></div>}
          vacio={() => 'Nadie coincide (tampoco en el padrón): usa consumidor final o créalo en Contactos.'} elegir={(c) => c && onElegir(c)} />
        <p className="pos-o" aria-hidden="true"><span>o consumidor final</span></p>
        <div className="ck-grid ck-grid--2">
          <label className="ck-field"><span className="ck-lbl">Nombre (opcional)</span><input className="ck-input" maxLength={200} value={nombre} placeholder="Consumidor final" onChange={(e) => setNombre(e.target.value)} /></label>
          <label className="ck-field"><span className="ck-lbl">RNC o cédula (opcional)</span><input className="ck-input" maxLength={20} inputMode="numeric" value={rnc} onChange={(e) => setRnc(e.target.value)} />
            <DatoPadron rnc={rnc} onUsar={(x) => setNombre(x.nombre)} /></label>
        </div>
      </div>
    </Modal>
  );
}

export function Cabeza({ cab, tipos, onCambiar }: { cab: Cab; tipos: { id: number; codigo: string; nombre: string }[]; onCambiar: (c: Partial<Cab>) => void }) {
  const [modal, setModal] = useState(false), [nota, setNota] = useState(!!cab.notas), c = cab.cliente, opc = useOpcionesVenta();
  return (
    <div className="pos-cab">
      <button type="button" className="pos-cli" onClick={() => setModal(true)} aria-label={`Cliente: ${c.nombre}. Cambiar`}>
        <span className="pos-cli__av" aria-hidden="true"><Icono n={c.tipo === 'paciente' ? 'heart-pulse' : c.tipo === 'final' ? 'user-round' : 'building-2'} /></span>
        <span className="pos-cli__t"><b>{c.nombre}</b><small>{[ORIGEN[c.tipo], c.rnc].filter(Boolean).join(' · ')}</small></span>
        <Icono n="chevron-right" />
      </button>
      <div className="pos-cab__f">
        <Alternar etiqueta="Tipo de venta" valor={cab.condicion} onCambiar={(v) => onCambiar({ condicion: v as Cab['condicion'] })}
          opciones={[{ valor: 'contado', etiqueta: 'Contado', icono: 'banknote' }, { valor: 'credito', etiqueta: 'Crédito', icono: 'calendar-clock' }]} />
        <select className="ck-select pos-ncf" aria-label="Comprobante" value={cab.ncf_tipo_id} onChange={(e) => onCambiar({ ncf_tipo_id: Number(e.target.value) })}>
          <option value={0}>Comprobante automático</option>{tipos.map((t) => <option key={t.id} value={t.id}>{t.codigo} · {t.nombre}</option>)}</select>
        <CamposVendedor o={opc} compacto ids="pos" valor={{ vendedor_id: cab.vendedor_id, sucursal_id: cab.sucursal_id }} onCambiar={(x) => onCambiar(x)} />
        {!nota && <Boton variante="ghost" icono="sticky-note" onClick={() => setNota(true)}>Nota</Boton>}
      </div>
      {nota && <input className="ck-input" maxLength={300} value={cab.notas} autoFocus={!cab.notas} placeholder="Nota para el cliente (sale en la factura)" aria-label="Nota"
        onChange={(e) => onCambiar({ notas: e.target.value })} />}
      {modal && <ModalCliente valor={c} onCerrar={() => setModal(false)} onElegir={(x) => { onCambiar({ cliente: x }); setModal(false); }} />}
    </div>
  );
}
