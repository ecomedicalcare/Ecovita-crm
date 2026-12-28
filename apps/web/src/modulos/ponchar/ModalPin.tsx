import { useState } from 'react';
import { ponerPinSchema } from '@ecovita/shared';
import { Boton, CampoControl, Modal, toast } from '@/kit';
import { APOYO, CAMPOS } from '../nomina/clases';
import { ponerPin } from './api';

/** El PIN del kiosco (pon-2b, D5): 6 números, solo los sabe la persona; se guarda cifrado. */
export function ModalPin({ abierto, cambiar, onCerrar }: { abierto: boolean; cambiar: boolean; onCerrar: () => void }) {
  const [f, setF] = useState({ pin: '', repetir: '' });
  const [ocupado, setOcupado] = useState(false);
  const cerrar = () => { setF({ pin: '', repetir: '' }); onCerrar(); };
  const guardar = async () => {
    const r = ponerPinSchema.safeParse(f);
    if (!r.success) { toast('error', r.error.issues[0]!.message); return; }
    setOcupado(true);
    try { toast('ok', (await ponerPin(r.data)).mensaje); cerrar(); } catch (e) { toast('error', (e as Error).message); } finally { setOcupado(false); }
  };
  const campo = (k: 'pin' | 'repetir') => <input className="ck-input tabular-nums" type="password" inputMode="numeric" autoComplete="new-password" maxLength={6}
    value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value.replace(/\D/g, '') })} />;
  return (
    <Modal sinAvisoCambios abierto={abierto} onCerrar={cerrar} icono="key-round" titulo={cambiar ? 'Cambiar mi PIN del kiosco' : 'Poner mi PIN del kiosco'}
      pie={<><Boton onClick={cerrar}>Cancelar</Boton><Boton variante="primary" icono="save" ocupado={ocupado} onClick={() => void guardar()}>Guardar PIN</Boton></>}>
      <form className="ck-apilado" noValidate onSubmit={(e) => { e.preventDefault(); void guardar(); }}>
        <p className={APOYO}>Con este PIN marcas en la tableta de recepción. No lo compartas: cada marca queda a tu nombre y con tu foto.</p>
        <div className={CAMPOS}>
          <CampoControl etiqueta="PIN de 6 números *">{campo('pin')}</CampoControl>
          <CampoControl etiqueta="Repite el PIN *">{campo('repetir')}</CampoControl>
        </div>
      </form>
    </Modal>
  );
}
