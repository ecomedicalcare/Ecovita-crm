import { useState } from 'react';
import { NOMBRE_MARCA, TIPOS_MARCA, ajusteSchema, type TipoMarca } from '@ecovita/shared';
import { Boton, CampoControl, Modal, toast } from '@/kit';
import { APOYO, CAMPOS } from '../nomina/clases';
import { pedirCorreccion } from './api';

/** Pedir una corrección (pon-2a, D12): la marca que faltó o salió mal, con la hora real y el motivo. La revisa RR. HH. */
const ahoraLocal = () => {
  const d = new Date(Date.now() - new Date().getTimezoneOffset() * 60_000);
  return d.toISOString().slice(0, 16);
};

export function ModalCorreccion({ abierto, onCerrar }: { abierto: boolean; onCerrar: () => void }) {
  const [f, setF] = useState<{ tipo: TipoMarca; hora: string; motivo: string }>({ tipo: 'entrada', hora: ahoraLocal(), motivo: '' });
  const [ocupado, setOcupado] = useState(false);
  const enviar = async () => {
    const r = ajusteSchema.safeParse({ ...f, marca_id: null });
    if (!r.success) { toast('error', r.error.issues[0]!.message); return; }
    setOcupado(true);
    try { toast('ok', (await pedirCorreccion(r.data)).mensaje); setF({ ...f, motivo: '' }); onCerrar(); }
    catch (e) { toast('error', (e as Error).message); } finally { setOcupado(false); }
  };
  return (
    <Modal abierto={abierto} onCerrar={onCerrar} icono="pencil" titulo="Pedir una corrección"
      pie={<><Boton onClick={onCerrar}>Cancelar</Boton><Boton variante="primary" icono="send" ocupado={ocupado} onClick={() => void enviar()}>Enviar a RR. HH.</Boton></>}>
      <form className="ck-apilado" noValidate onSubmit={(e) => { e.preventDefault(); void enviar(); }}>
        <p className={APOYO}>Para una marca que olvidaste o que no pudiste hacer. Tu marca original no se borra: la corrección queda aparte, con quién la aprobó.</p>
        <div className={CAMPOS}>
          <CampoControl etiqueta="Marca">
            <select className="ck-input" value={f.tipo} onChange={(e) => setF({ ...f, tipo: e.target.value as TipoMarca })}>
              {TIPOS_MARCA.map((t) => <option key={t} value={t}>{NOMBRE_MARCA[t]}</option>)}
            </select>
          </CampoControl>
          <CampoControl etiqueta="Fecha y hora reales *"><input className="ck-input tabular-nums" type="datetime-local" max={ahoraLocal()} value={f.hora} onChange={(e) => setF({ ...f, hora: e.target.value })} /></CampoControl>
        </div>
        <CampoControl etiqueta="Motivo *"><textarea className="ck-input" rows={3} maxLength={300} value={f.motivo} onChange={(e) => setF({ ...f, motivo: e.target.value })} placeholder="Se me olvidó marcar la salida" /></CampoControl>
      </form>
    </Modal>
  );
}
