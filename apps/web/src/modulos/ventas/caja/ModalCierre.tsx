import { Fragment, useMemo, useState } from 'react';
import { DENOMINACIONES, type EstadoCaja } from '@ecovita/shared';
import { Boton, Modal, toast } from '@/kit';
import * as api from '../api';

/**
 * Cerrar el turno: contar el efectivo billete por billete (o escribir el total) y compararlo en vivo con lo esperado
 * (fondo + efectivo cobrado + entradas − salidas de la caja). Si la diferencia pasa de la tolerada, pide explicar qué pasó en las notas.
 */
/** ag-2: el turno propio (con lo esperado a la vista) o el de otra persona / en revisión (`ajeno`: el supervisor cuenta sin ver lo esperado). */
type Turno = { id?: number; numero: string; fondo: number; esperado?: number | null; vivo?: { efectivo: number; entradas?: number; salidas?: number; extranjero?: Record<string, number> } };
export function ModalCierre({ c, ajustes, onCerrar, ajeno = false }: { c: Turno; ajustes: EstadoCaja['ajustes']; onCerrar: (ok: boolean) => void; ajeno?: boolean }) {
  const [conteo, setConteo] = useState<Record<string, string>>({}), [total, setTotal] = useState(''), [notas, setNotas] = useState(''), [oc, setOc] = useState(false);
  const [rUser, setRUser] = useState(''), [rClave, setRClave] = useState(''), [reconteo, setReconteo] = useState(false);
  const contado = useMemo(() => ajustes.conteo ? DENOMINACIONES.reduce((a, d) => a + d * (Number(conteo[d]) || 0), 0) : Number(total) || 0, [conteo, total, ajustes.conteo]);
  const ciego = ajeno || c.esperado == null, dif = ciego ? 0 : Math.round((contado - c.esperado!) * 100) / 100, fuera = Math.abs(dif) > ajustes.tolerada, falta = fuera && notas.trim().length < 5;
  const enviar = async () => {
    if (falta) return;
    setOc(true);
    try {
      const id = ajeno ? c.id : undefined, rec = rUser.trim() ? { recibe_usuario: rUser.trim(), recibe_clave: rClave } : {};
      const r = await api.cerrarCaja(ajustes.conteo ? { id, conteo: Object.fromEntries(DENOMINACIONES.map((d) => [String(d), Number(conteo[d]) || 0])), notas, ...rec } : { id, contado, notas, ...rec });
      // ag-2c §4.7: en el cierre ciego, el primer conteo que no cuadra pide contar otra vez (sin decir cuánto)
      if (r.reconteo) { toast('warn', r.mensaje); setReconteo(true); setConteo({}); setTotal(''); return; }
      toast('ok', r.mensaje); onCerrar(true);
    } catch (e) { toast('error', (e as Error).message); } finally { setOc(false); }
  };
  return (
    <Modal abierto onCerrar={() => onCerrar(false)} titulo={`${ajeno ? 'Contar y cerrar' : 'Cerrar caja'} ${c.numero}`} subtitulo="Cuenta el efectivo que hay en la caja" icono="lock" tamano="lg"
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
          {!ciego && <><dt>Efectivo cobrado</dt><dd>{api.dinero(c.vivo?.efectivo ?? 0)}</dd>
          {!!c.vivo?.salidas && <><dt>Gastos y depósitos de la caja</dt><dd>−{api.dinero(c.vivo.salidas)}</dd></>}
          {!!c.vivo?.entradas && <><dt>Reposiciones de la caja</dt><dd>+{api.dinero(c.vivo.entradas)}</dd></>}
          {Object.entries(c.vivo?.extranjero ?? {}).filter(([, m]) => m).map(([mon, m]) => <Fragment key={mon}><dt>Efectivo en {mon} (cuéntalo aparte)</dt><dd>{mon} {m.toLocaleString('es-DO', { minimumFractionDigits: 2 })}</dd></Fragment>)}
          <dt><b>Esperado en caja</b></dt><dd><b>{api.dinero(c.esperado!)}</b></dd></>}
          <dt><b>Contado</b></dt><dd><b>{api.dinero(contado)}</b></dd>
          {!ciego && <><dt>Diferencia</dt><dd className={dif === 0 ? 'cj-ok' : fuera ? 'vt-mal' : 'cj-ojo'}>{dif === 0 ? 'Cuadra exacto' : `${dif > 0 ? 'Sobran' : 'Faltan'} ${api.dinero(Math.abs(dif))}`}</dd></>}
        </dl>
        {reconteo && <p className="ck-hint cj-ojo" role="status">El primer conteo no cuadró: vuelve a contar billete por billete. Si sigue sin cuadrar, explica en las notas.</p>}
        {ciego && <p className="ck-hint">Conteo sin ver lo esperado: la diferencia sale al cerrar. Si pasa de lo tolerado ({api.dinero(ajustes.tolerada)}), explica en las notas y queda por aprobar.</p>}
        <label className="ck-field cj-notas"><span className="ck-lbl">Notas del cierre{fuera ? ' (obligatorias: la diferencia pasa de lo tolerado)' : ''}</span>
          <textarea className="ck-textarea" rows={2} maxLength={500} value={notas} onChange={(e) => setNotas(e.target.value)} placeholder="Observaciones del turno" /></label>
        {/* ag-2b §4.1 (Carlos): quien recibe el dinero lo confirma con su usuario y contraseña; queda en el cierre y en el impreso */}
        <fieldset className="cj-recibe"><legend className="ck-lbl">Recibe el dinero (opcional)</legend>
          <input className="ck-input" autoComplete="off" maxLength={80} value={rUser} placeholder="Usuario de quien recibe" aria-label="Usuario de quien recibe" onChange={(e) => setRUser(e.target.value)} />
          <input className="ck-input" type="password" autoComplete="off" maxLength={120} value={rClave} placeholder="Su contraseña" aria-label="Contraseña de quien recibe" onChange={(e) => setRClave(e.target.value)} />
          <small className="ck-hint">No puede ser el mismo cajero.</small></fieldset>
      </div>
    </Modal>
  );
}
