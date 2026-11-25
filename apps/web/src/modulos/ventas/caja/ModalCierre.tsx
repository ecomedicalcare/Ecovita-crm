import { useMemo, useState } from 'react';
import { DENOMINACIONES, type EstadoCaja } from '@ecovita/shared';
import { Boton, Modal, toast } from '@/kit';
import * as api from '../api';

/**
 * Cerrar el turno: contar el efectivo billete por billete (o escribir el total) y compararlo en vivo con lo esperado
 * (fondo + efectivo cobrado). Si la diferencia pasa de la tolerada, pide explicar qué pasó en las notas.
 */
type Mia = NonNullable<EstadoCaja['mia']>;
export function ModalCierre({ c, ajustes, onCerrar }: { c: Mia; ajustes: EstadoCaja['ajustes']; onCerrar: (ok: boolean) => void }) {
  const [conteo, setConteo] = useState<Record<string, string>>({}), [total, setTotal] = useState(''), [notas, setNotas] = useState(''), [oc, setOc] = useState(false);
  const contado = useMemo(() => ajustes.conteo ? DENOMINACIONES.reduce((a, d) => a + d * (Number(conteo[d]) || 0), 0) : Number(total) || 0, [conteo, total, ajustes.conteo]);
  const dif = Math.round((contado - c.esperado) * 100) / 100, fuera = Math.abs(dif) > ajustes.tolerada, falta = fuera && notas.trim().length < 5;
  const enviar = async () => {
    if (falta) return;
    setOc(true);
    try {
      const r = await api.cerrarCaja(ajustes.conteo ? { conteo: Object.fromEntries(DENOMINACIONES.map((d) => [String(d), Number(conteo[d]) || 0])), notas } : { contado, notas });
      toast('ok', r.mensaje); onCerrar(true);
    } catch (e) { toast('error', (e as Error).message); } finally { setOc(false); }
  };
  return (
    <Modal abierto onCerrar={() => onCerrar(false)} titulo={`Cerrar caja ${c.numero}`} subtitulo="Cuenta el efectivo que hay en la caja" icono="lock" tamano="lg"
      onSubmit={(e) => { e.preventDefault(); void enviar(); }}
      pie={<><Boton variante="ghost" onClick={() => onCerrar(false)}>Cancelar</Boton><Boton variante="primary" icono="lock" ocupado={oc} disabled={oc || falta} onClick={() => void enviar()}>Cerrar el turno</Boton></>}>
      <div className="cj-cierre">
        {ajustes.conteo ? <div className="cj-billetes">{DENOMINACIONES.map((d) => (
          <label key={d} className="cj-billete"><span>{d >= 50 ? 'Billete' : 'Moneda'} <b>{d.toLocaleString('es-DO')}</b></span>
            <input className="ck-input" type="number" min={0} step={1} inputMode="numeric" value={conteo[d] ?? ''} placeholder="0" aria-label={`Cantidad de ${d}`}
              onChange={(e) => setConteo((x) => ({ ...x, [d]: e.target.value }))} /><em>{api.dinero(d * (Number(conteo[d]) || 0))}</em></label>))}</div>
          : <label className="ck-field"><span className="ck-lbl">Efectivo contado</span><input className="ck-input" type="number" min={0} step="0.01" autoFocus value={total} onChange={(e) => setTotal(e.target.value)} /></label>}
        <dl className="cj-cuadre">
          <dt>Fondo inicial</dt><dd>{api.dinero(c.fondo)}</dd>
          <dt>Efectivo cobrado</dt><dd>{api.dinero(c.vivo.efectivo)}</dd>
          <dt><b>Esperado en caja</b></dt><dd><b>{api.dinero(c.esperado)}</b></dd>
          <dt><b>Contado</b></dt><dd><b>{api.dinero(contado)}</b></dd>
          <dt>Diferencia</dt><dd className={dif === 0 ? 'cj-ok' : fuera ? 'vt-mal' : 'cj-ojo'}>{dif === 0 ? 'Cuadra exacto' : `${dif > 0 ? 'Sobran' : 'Faltan'} ${api.dinero(Math.abs(dif))}`}</dd>
        </dl>
        <label className="ck-field cj-notas"><span className="ck-lbl">Notas del cierre{fuera ? ' (obligatorias: la diferencia pasa de lo tolerado)' : ''}</span>
          <textarea className="ck-textarea" rows={2} maxLength={500} value={notas} onChange={(e) => setNotas(e.target.value)} placeholder="Observaciones del turno" /></label>
      </div>
    </Modal>
  );
}
