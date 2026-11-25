import type { ClienteVenta } from '@ecovita/shared';
import { Autocompletar, Boton, BotonIcono, Icono } from '@/kit';
import { DatoPadron } from '../../contactos/DatoPadron';
import '../../contactos/contactos.css';
import * as api from '../api';

/** Cliente de la factura: buscar un contacto o un paciente (por nombre, RNC o cédula) o facturar a consumidor final. */
export const FINAL: ClienteVenta = { tipo: 'final', id: null, nombre: 'Consumidor final', rnc: '', correo: '', telefono: '', tipo_ncf: '', dias_credito: 0 };
const ORIGEN = { contacto: 'Cliente', paciente: 'Paciente', final: 'Sin datos fiscales', padron: 'Padrón DGII' } as const;

export function Cliente({ valor, onCambiar }: { valor: ClienteVenta | null; onCambiar: (c: ClienteVenta | null) => void }) {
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
      </> : <div className="vt-cli__busca">
        <Autocompletar<ClienteVenta> className="ck-input" placeholder="Buscar cliente o paciente por nombre, RNC o cédula" aria-label="Buscar cliente" buscar={api.clientes}
          pintar={(c) => <div className="ck-ac__t"><b>{c.nombre}</b><small>{[ORIGEN[c.tipo], c.rnc, c.telefono].filter(Boolean).join(' · ')}</small></div>}
          vacio={() => 'Nadie coincide (tampoco en el padrón de la DGII): créalo en Contactos o factura a consumidor final.'} elegir={(c) => c && onCambiar(c)} />
        <Boton variante="ghost" icono="user-round" onClick={() => onCambiar({ ...FINAL })}>Consumidor final</Boton>
      </div>}
    </section>
  );
}
