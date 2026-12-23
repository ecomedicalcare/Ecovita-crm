import { useEffect, useState } from 'react';
import { NOMBRE_QUIEN, medicoArsSchema, type QuienFactura } from '@ecovita/shared';
import { Alternar, Boton, Campo, CampoControl, confirmar, Modal, toast } from '@/kit';

import { APOYO, CAMPOS } from '../clases';
import { guardarMedicoArs, quitarMedicoArs } from './api';

/**
 * Una ARS de un médico (hon-2a, A1): su código de prestador en esa ARS y quién le factura. Se abre desde Honorarios ›
 * Quién factura y desde la ficha del médico. Quitarla deja que vuelva a facturar la clínica.
 */
export type ArsAbierta = { medico_id: number | null; ars_id: number | null; codigo: string | null; factura: QuienFactura; existe: boolean };
const OPCIONES = (['clinica', 'medico'] as const).map((v) => ({ valor: v, etiqueta: NOMBRE_QUIEN[v] }));

export function ModalMedicoArs({ abierta, medicos, ars, onCerrar }: {
  abierta: ArsAbierta | null; medicos: { id: number; nombre: string }[]; ars: { id: number; nombre: string }[]; onCerrar: () => void;
}) {
  const [f, setF] = useState({ medico: '', ars: '', codigo: '', factura: 'medico' as QuienFactura });
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => {
    if (abierta) setF({ medico: String(abierta.medico_id ?? ''), ars: String(abierta.ars_id ?? ''), codigo: abierta.codigo ?? '', factura: abierta.factura });
  }, [abierta]);
  if (!abierta) return null;
  const nombreMed = medicos.find((m) => m.id === abierta.medico_id)?.nombre;
  const nombreArs = ars.find((a) => a.id === abierta.ars_id)?.nombre;
  const guardar = async () => {
    if (!f.medico) { toast('error', 'Elige el médico.'); return; }
    const x = medicoArsSchema.safeParse({ medico_id: Number(f.medico), ars_id: Number(f.ars) || 0, codigo: f.codigo, factura: f.factura });
    if (!x.success) { toast('error', x.error.issues[0]!.message); return; }
    setOcupado(true);
    try { toast('ok', (await guardarMedicoArs(x.data)).mensaje); onCerrar(); } catch (e) { toast('error', (e as Error).message); } finally { setOcupado(false); }
  };
  const quitar = async () => {
    if (!(await confirmar({ title: `¿Quitar ${nombreArs ?? 'esta ARS'}?`, text: 'Vuelve a facturarle la clínica, y se borra el código de prestador anotado.', icon: 'warning', confirmButtonText: 'Quitar' })).isConfirmed) return;
    setOcupado(true);
    try { toast('ok', (await quitarMedicoArs(abierta.medico_id!, abierta.ars_id!)).mensaje); onCerrar(); } catch (e) { toast('error', (e as Error).message); } finally { setOcupado(false); }
  };
  return (
    <Modal abierto onCerrar={onCerrar} icono="landmark" titulo={abierta.existe ? `${nombreArs} · ${nombreMed}` : 'Anotar una ARS'}
      pie={<>{abierta.existe && <Boton variante="danger-ghost" icono="trash-2" className="mr-auto" disabled={ocupado} onClick={() => void quitar()}>Quitar</Boton>}
        <Boton onClick={onCerrar}>Cancelar</Boton><Boton variante="primary" icono="save" ocupado={ocupado} onClick={() => void guardar()}>Guardar</Boton></>}>
      <form className="ck-apilado" noValidate onSubmit={(e) => { e.preventDefault(); void guardar(); }}>
        <p className={APOYO}>Quien tiene el contrato con la ARS es quien le factura. Si le factura el médico, la parte de la ARS no se le liquida: se la paga la ARS a él.</p>
        {!abierta.existe && <div className={CAMPOS}>
          {abierta.medico_id == null && <CampoControl etiqueta="Médico *"><select className="ck-select w-full" value={f.medico} onChange={(e) => setF({ ...f, medico: e.target.value })}>
            <option value="">Elige el médico</option>{medicos.map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}</select></CampoControl>}
          <CampoControl etiqueta="ARS *"><select className="ck-select w-full" value={f.ars} onChange={(e) => setF({ ...f, ars: e.target.value })}>
            <option value="">Elige la ARS</option>{ars.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}</select></CampoControl>
        </div>}
        <div className={CAMPOS}>
          <CampoControl etiqueta="Código de prestador" ayuda="El que le dio esa ARS al médico (opcional)">
            <Campo maxLength={30} autoComplete="off" value={f.codigo} onChange={(e) => setF({ ...f, codigo: e.target.value })} /></CampoControl>
          <CampoControl etiqueta="Quién le factura"><Alternar etiqueta="Quién le factura a esta ARS" opciones={OPCIONES} valor={f.factura} onCambiar={(v) => setF({ ...f, factura: v as QuienFactura })} /></CampoControl>
        </div>
      </form>
    </Modal>
  );
}
