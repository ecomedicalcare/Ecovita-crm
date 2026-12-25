import { useEffect, useState } from 'react';
import { NOMBRE_QUIEN, medicoArsSchema, type QuienFactura } from '@ecovita/shared';
import { Alternar, Boton, Campo, CampoControl, confirmar, Modal, toast, Seleccion, Apilado, useErrores, useCambios } from '@/kit';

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
  const cambios = useCambios(f, !!abierta, abierta);
  const e = useErrores();
  useEffect(() => {
    if (abierta) setF({ medico: String(abierta.medico_id ?? ''), ars: String(abierta.ars_id ?? ''), codigo: abierta.codigo ?? '', factura: abierta.factura });
  }, [abierta]);
  if (!abierta) return null;
  const nombreMed = medicos.find((m) => m.id === abierta.medico_id)?.nombre;
  const nombreArs = ars.find((a) => a.id === abierta.ars_id)?.nombre;
  const guardar = async () => {
    if (ocupado) return;
    if (!f.medico) { toast('error', 'Elige el médico.'); return; }
    const d = e.validar(medicoArsSchema.safeParse({ medico_id: Number(f.medico), ars_id: Number(f.ars) || 0, codigo: f.codigo, factura: f.factura }));
    if (!d) return;
    setOcupado(true);
    try { toast('ok', (await guardarMedicoArs(d)).mensaje); onCerrar(); } catch (e) { toast('error', (e as Error).message); } finally { setOcupado(false); }
  };
  const quitar = async () => {
    if (!(await confirmar({ title: `¿Quitar ${nombreArs ?? 'esta ARS'}?`, text: 'Vuelve a facturarle la clínica, y se borra el código de prestador anotado.', icon: 'warning', confirmButtonText: 'Quitar ARS' })).isConfirmed) return;
    setOcupado(true);
    try { toast('ok', (await quitarMedicoArs(abierta.medico_id!, abierta.ars_id!)).mensaje); onCerrar(); } catch (e) { toast('error', (e as Error).message); } finally { setOcupado(false); }
  };
  return (
    <Modal abierto onCerrar={onCerrar} antesDeCerrar={cambios.preguntar} icono="landmark" titulo={abierta.existe ? `${nombreArs} · ${nombreMed}` : 'Anotar una ARS'}
      pie={<>{abierta.existe && <Boton variante="danger-ghost" icono="trash-2" className="mr-auto" disabled={ocupado} onClick={() => void quitar()}>Quitar</Boton>}
        <Boton onClick={cambios.cerrarCon(onCerrar)}>Cancelar</Boton><Boton variante="primary" icono="save" ocupado={ocupado} onClick={() => void guardar()}>Guardar ARS</Boton></>}>
      <Apilado como="form" noValidate onSubmit={(e) => { e.preventDefault(); void guardar(); }}>
        <p className={APOYO}>Quien tiene el contrato con la ARS es quien le factura. Si le factura el médico, la parte de la ARS no se le liquida: se la paga la ARS a él.</p>
        {!abierta.existe && <div className={CAMPOS}>
          {abierta.medico_id == null && <CampoControl etiqueta="Médico *" {...e.para('medico_id')}><Seleccion valor={f.medico} onCambiar={(v) => setF({ ...f, medico: v })} opciones={[{ valor: "", etiqueta: "Elige el médico" }, ...medicos.map((m) => ({ valor: String(m.id), etiqueta: m.nombre }))]} /></CampoControl>}
          <CampoControl etiqueta="ARS *" {...e.para('ars_id')}><Seleccion valor={f.ars} onCambiar={(v) => setF({ ...f, ars: v })} opciones={[{ valor: "", etiqueta: "Elige la ARS" }, ...ars.map((a) => ({ valor: String(a.id), etiqueta: a.nombre }))]} /></CampoControl>
        </div>}
        <div className={CAMPOS}>
          <CampoControl etiqueta="Código de prestador" ayuda="El que le dio esa ARS al médico (opcional)" {...e.para('codigo')}>
            <Campo maxLength={30} autoComplete="off" value={f.codigo} onChange={(e) => setF({ ...f, codigo: e.target.value })} /></CampoControl>
          <CampoControl etiqueta="Quién le factura" {...e.para('factura')}><Alternar etiqueta="Quién le factura a esta ARS" opciones={OPCIONES} valor={f.factura} onCambiar={(v) => setF({ ...f, factura: v as QuienFactura })} /></CampoControl>
        </div>
      </Apilado>
    </Modal>
  );
}
