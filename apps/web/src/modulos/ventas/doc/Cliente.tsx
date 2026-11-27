import type { ClienteVenta } from '@ecovita/shared';
import { Autocompletar, Boton, BotonIcono, Icono } from '@/kit';
import { DatoPadron } from '../../contactos/DatoPadron';
import '../../contactos/contactos.css';
import * as api from '../api';

/** Cliente de la factura: buscar un contacto o un paciente (por nombre, RNC o cédula) o facturar a consumidor final. */
export const FINAL: ClienteVenta = { tipo: 'final', id: null, nombre: 'Consumidor final', rnc: '', correo: '', telefono: '', tipo_ncf: '', dias_credito: 0 };
const ORIGEN = { contacto: 'Cliente', paciente: 'Paciente', final: 'Sin datos fiscales', padron: 'Padrón DGII' } as const;

export type Atendido = { id: number; nombre: string } | null;
export function Cliente({ valor, onCambiar, atendido = null, onAtendido }: { valor: ClienteVenta | null; onCambiar: (c: ClienteVenta | null) => void; atendido?: Atendido;
  onAtendido?: (a: Atendido) => void }) {
  return (
    <section className="ck-card ck-sec vt-sec" aria-label="Cliente">
      <h2><Icono n="user-round" /> Cliente</h2>
      {valor ? <>
        <div className="vt-cli">
          <span className="vt-cli__av"><Icono n={valor.tipo === 'paciente' ? 'heart-pulse' : valor.tipo === 'final' ? 'user-round' : valor.tipo === 'padron' ? 'badge-check' : 'building-2'} /></span>
          <div className="vt-cli__t"><b>{valor.nombre}</b><small>{[ORIGEN[valor.tipo], valor.rnc, valor.correo, valor.dias_credito ? `${valor.dias_credito} días de crédito` : ''].filter(Boolean).join(' · ')}</small></div>
          <BotonIcono icono="x" etiqueta="Cambiar el cliente" onClick={() => onCambiar(null)} />
        </div>
        {valor.tipo === 'final' && <div className="ck-grid vt-cli__extra">
          <label className="ck-field"><span className="ck-lbl">Nombre (opcional)</span><input className="ck-input" maxLength={200} value={valor.nombre === FINAL.nombre ? '' : valor.nombre}
            placeholder="Consumidor final" onChange={(e) => onCambiar({ ...valor, nombre: e.target.value || FINAL.nombre })} /></label>
          <label className="ck-field"><span className="ck-lbl">RNC o cédula (opcional)</span><input className="ck-input" maxLength={20} inputMode="numeric" value={valor.rnc}
            placeholder="Para crédito fiscal escribe el RNC" onChange={(e) => onCambiar({ ...valor, rnc: e.target.value })} />
            <DatoPadron rnc={valor.rnc} onUsar={(x) => onCambiar({ ...valor, nombre: x.nombre })} /></label>
        </div>}
        {/* ag-4 / D-A4: factura a una empresa y la cita a nombre del paciente atendido (salud ocupacional) */}
        {onAtendido && ((valor.tipo === 'contacto' && !valor.paciente_id) || valor.tipo === 'padron') && <div className="vt-cli__atendido">
          {atendido ? <div className="vt-cli"><span className="vt-cli__av"><Icono n="heart-pulse" /></span>
            <div className="vt-cli__t"><b>{atendido.nombre}</b><small>Paciente atendido · su cita se crea al emitir</small></div>
            <BotonIcono icono="x" etiqueta="Quitar el paciente atendido" onClick={() => onAtendido(null)} /></div>
            : <label className="ck-field"><span className="ck-lbl">Paciente atendido (opcional)</span>
              <Autocompletar<ClienteVenta> className="ck-input" placeholder="Buscar el paciente por nombre o cédula" aria-label="Buscar el paciente atendido"
                buscar={(q) => api.clientes(q).then((l) => l.filter((c) => c.tipo === 'paciente' || !!c.paciente_id))}
                pintar={(c) => <div className="ck-ac__t"><b>{c.nombre}</b><small>{[c.rnc, c.telefono].filter(Boolean).join(' · ')}</small></div>}
                vacio={() => 'Ningún paciente coincide.'} elegir={(c) => { const id = c?.paciente_id ?? (c?.tipo === 'paciente' ? c.id : null); if (c && id) onAtendido({ id, nombre: c.nombre }); }} />
              <small className="ck-hint">Si la factura es de una empresa por un estudio de su empleado, elige al empleado: la cita y sus estudios quedan a su nombre.</small></label>}
        </div>}
      </> : <div className="vt-cli__busca">
        <Autocompletar<ClienteVenta> className="ck-input" placeholder="Buscar cliente o paciente por nombre, RNC o cédula" aria-label="Buscar cliente" buscar={api.clientes}
          pintar={(c) => <div className="ck-ac__t"><b>{c.nombre}</b><small>{[ORIGEN[c.tipo], c.rnc, c.telefono].filter(Boolean).join(' · ')}</small></div>}
          vacio={() => 'Nadie coincide (tampoco en el padrón de la DGII): créalo en Contactos o factura a consumidor final.'} elegir={(c) => c && onCambiar(c)} />
        <Boton variante="ghost" icono="user-round" onClick={() => onCambiar({ ...FINAL })}>Consumidor final</Boton>
      </div>}
    </section>
  );
}
