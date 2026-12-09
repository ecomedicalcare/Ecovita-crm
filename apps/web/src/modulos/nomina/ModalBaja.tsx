import { useEffect, useState } from 'react';
import type { EmpleadoNomFila } from '@ecovita/shared';
import { Boton, Modal, toast } from '@/kit';
import { darBaja } from './api';
import { APOYO, CAMPOS } from './clases';
import { Campo } from './ficha/FormDatos';

/** Dar de baja (nom-1): fecha de salida y motivo. No borra nada; la liquidación y las prestaciones llegan en nom-8. */
export function ModalBaja({ e, onCerrar }: { e: EmpleadoNomFila | null; onCerrar: () => void }) {
  const hoy = new Date().toLocaleDateString('en-CA');
  const [f, setF] = useState({ salida: hoy, motivo: '' });
  const [ocupado, setOcupado] = useState(false);
  const [err, setErr] = useState(false);
  useEffect(() => { if (e) { setF({ salida: hoy, motivo: '' }); setErr(false); } }, [e, hoy]);
  const guardar = async () => {
    if (!e) return;
    if (f.motivo.trim().length < 3) { setErr(true); return; }
    setOcupado(true);
    try { toast('ok', (await darBaja({ id: e.id, ...f, motivo: f.motivo.trim() })).mensaje); onCerrar(); }
    catch (x) { toast('error', (x as Error).message); } finally { setOcupado(false); }
  };
  return (
    <Modal abierto={!!e} onCerrar={onCerrar} icono="user-x" titulo={e ? `Dar de baja a ${e.nombre}` : 'Dar de baja'} subtitulo="Queda su historial; se puede reingresar."
      pie={<><Boton onClick={onCerrar}>Cancelar</Boton>
        <Boton variante="danger" icono="user-x" ocupado={ocupado} onClick={() => void guardar()}>Dar de baja</Boton></>}>
      <form className="ck-apilado" noValidate onSubmit={(x) => { x.preventDefault(); void guardar(); }}>
        <div className={CAMPOS}>
          <Campo etiqueta="Fecha de salida *"><input className="ck-input" type="date" value={f.salida} onChange={(x) => setF({ ...f, salida: x.target.value })} /></Campo>
          <Campo etiqueta="Motivo *"><input className="ck-input" maxLength={300} placeholder="Renuncia, desahucio, fin de contrato…" value={f.motivo}
            aria-invalid={err || undefined} onChange={(x) => { setF({ ...f, motivo: x.target.value }); setErr(false); }} /></Campo>
        </div>
        {err && <p className="ck-tag ck-tag--danger m-0 self-start" role="alert">Escribe el motivo de la salida (al menos 3 letras).</p>}
        <p className={APOYO}>El cálculo de prestaciones y la liquidación llegarán con la fase de salidas (nom-8).</p>
      </form>
    </Modal>
  );
}
