import { useEffect, useState } from 'react';
import { COBRO_DEF, VARIABLES_COBRO, type FinanzasEmpresa } from '@ecovita/shared';
import { Boton, Modal, fecha, money, toast } from '@/kit';
import { recordar } from './api-finanzas';
import { ERROR } from '../clases';

/**
 * Recordatorio de cobro por correo (empresas-6): sale de la cuenta de la clínica con el saldo, lo vencido y la lista de
 * facturas abiertas, que el servidor pone en {detalle} al enviar. El mensaje se puede ajustar antes de mandarlo; queda la
 * fecha del último recordatorio en la empresa y el envío en la bitácora.
 */
export function ModalRecordatorio({ empresa, d, abierto, onCerrar }: { empresa: number; d: FinanzasEmpresa; abierto: boolean; onCerrar: () => void }) {
  const [destino, setDestino] = useState(''), [asunto, setAsunto] = useState(COBRO_DEF.asunto), [cuerpo, setCuerpo] = useState(COBRO_DEF.cuerpo);
  const [error, setError] = useState(''), [ocupado, setOcupado] = useState(false);
  useEffect(() => {
    if (abierto) { setDestino(d.contacto?.correo || d.correo_empresa); setAsunto(COBRO_DEF.asunto); setCuerpo(COBRO_DEF.cuerpo); setError(''); }
  }, [abierto, d.contacto?.correo, d.correo_empresa]);
  const abiertas = d.facturas.filter((f) => f.saldo > 0.004 && f.estado !== 'borrador');
  const saldo = abiertas.reduce((a, f) => a + f.saldo, 0), vencido = abiertas.filter((f) => f.estado === 'vencida').reduce((a, f) => a + f.saldo, 0);

  const enviar = async () => {
    setError('');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(destino.trim())) return setError('Escribe un correo válido.');
    setOcupado(true);
    try { toast('ok', (await recordar(empresa, { destino: destino.trim(), asunto, cuerpo })).msg); onCerrar(); }
    catch (x) { setError((x as Error).message); } finally { setOcupado(false); }
  };
  return (
    <Modal abierto={abierto} onCerrar={onCerrar} icono="bell-ring" titulo="Recordar el cobro" tamano="lg"
      subtitulo={`Saldo ${money(saldo)}${vencido > 0.004 ? ` · vencido ${money(vencido)}` : ''} en ${abiertas.length} ${abiertas.length === 1 ? 'factura' : 'facturas'}.`}
      pie={<><Boton onClick={onCerrar}>Cancelar</Boton><Boton variante="primary" icono="send" ocupado={ocupado} onClick={() => void enviar()}>Enviar recordatorio</Boton></>}>
      <form className="ck-apilado" noValidate onSubmit={(x) => { x.preventDefault(); void enviar(); }}>
        {d.recordado_en && <p className="m-0 text-sm text-muted-foreground">Último recordatorio: {fecha(d.recordado_en)}.</p>}
        <label className="ck-field m-0"><span className="ck-label">Para</span>
          <input className="ck-input w-full" type="email" inputMode="email" autoComplete="email" maxLength={160} required value={destino} onChange={(x) => setDestino(x.target.value)}
            placeholder="cuentasporpagar@empresa.com" /></label>
        <label className="ck-field m-0"><span className="ck-label">Asunto</span>
          <input className="ck-input w-full" maxLength={200} value={asunto} onChange={(x) => setAsunto(x.target.value)} /></label>
        <label className="ck-field m-0"><span className="ck-label">Mensaje</span>
          <textarea className="ck-textarea w-full" rows={9} maxLength={4000} value={cuerpo} onChange={(x) => setCuerpo(x.target.value)} /></label>
        <p className="m-0 text-xs text-muted-foreground">Se rellenan al enviar: {VARIABLES_COBRO.join(' ')}. {'{detalle}'} es la lista de facturas abiertas.</p>
        {error && <p className={ERROR} role="alert">{error}</p>}
      </form>
    </Modal>
  );
}
