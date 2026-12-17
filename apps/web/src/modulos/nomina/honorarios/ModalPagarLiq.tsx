import { useEffect, useState } from 'react';
import { retencionNueva, type DetalleLiqHonorario } from '@ecovita/shared';
import { Boton, CampoControl, Modal, money, toast } from '@/kit';
import { ErrorApi } from '@/lib/api';
import { useConsulta } from '@/lib/consulta';
import { CLAVE_CATALOGO, catalogo } from '../api';
import { APOYO, CAMPOS } from '../clases';
import { hoyRD } from '../novedades/comun';
import { pagarLiquidacion } from './api';

/**
 * Pagar una liquidación (hon-3b, L8 y L10): desde una caja o un banco, parcial o total. Antes del primer pago se confirma
 * la retención con la tasa del día del pago; si cambió, la API avisa y quien paga confirma el nuevo neto.
 */
export function ModalPagarLiq({ l, onCerrar }: { l: DetalleLiqHonorario | null; onCerrar: () => void }) {
  const { datos: cat } = useConsulta(CLAVE_CATALOGO, catalogo, { activa: !!l });
  const saldo = l?.compra?.saldo ?? 0;
  const [f, setF] = useState({ origen: '', referencia: '', fecha: hoyRD(), monto: '' });
  const [tasa, setTasa] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => { if (l) { setF({ origen: '', referencia: '', fecha: hoyRD(), monto: String(l.compra?.saldo ?? '') }); setTasa(null); setErr(null); } }, [l]);
  // L8: si hoy la tasa es otra y no se ha pagado nada, se avisa antes de enviar (la API lo confirma con la fecha elegida)
  const cambia = l && l.tasa_hoy != null && l.tasa_hoy !== l.retencion_pct && !(l.compra?.pagado) ? retencionNueva(l.bruto, l.persona, l.tasa_hoy) : null;
  const pagar = async () => {
    if (!l) return;
    const monto = Number(f.monto);
    if (!f.origen) { setErr('Elija de dónde sale el dinero.'); return; }
    if (!(monto > 0)) { setErr('Escriba el monto.'); return; }
    setOcupado(true);
    try {
      toast('ok', (await pagarLiquidacion({ id: l.id, monto, fecha: f.fecha, origen: f.origen, ...(f.referencia ? { referencia: f.referencia } : {}),
        ...(tasa ? { confirmar_tasa: true } : {}) })).mensaje);
      onCerrar();
    } catch (x) {
      if (x instanceof ErrorApi && x.codigo === 'tasa') setTasa(x.message); else setErr((x as Error).message);
    }
    setOcupado(false);
  };
  return (
    <Modal abierto={!!l} onCerrar={onCerrar} icono="hand-coins" titulo={l ? `Pagar ${l.numero}` : ''}
      subtitulo={l ? `${l.medico} · saldo ${money(saldo)}` : ''}
      pie={<><Boton onClick={onCerrar}>Cancelar</Boton>
        <Boton variante="primary" icono="check" ocupado={ocupado} onClick={() => void pagar()}>{tasa ? 'Ajustar y pagar' : 'Registrar el pago'}</Boton></>}>
      <form className="ck-apilado" noValidate onSubmit={(x) => { x.preventDefault(); void pagar(); }}>
        <div className={CAMPOS}>
          <CampoControl etiqueta="Sale de *" ancho>
            <select className="ck-select w-full" value={f.origen} aria-invalid={(!!err && !f.origen) || undefined}
              onChange={(x) => { setF({ ...f, origen: x.target.value }); setErr(null); }}>
              <option value="">Elija el banco o la caja…</option>
              {(cat?.origenes ?? []).map((o) => <option key={o.valor} value={o.valor}>{o.nombre} · {money(o.saldo)}</option>)}
            </select>
          </CampoControl>
          <CampoControl etiqueta="Monto *">
            <input className="ck-input tabular-nums" type="number" inputMode="decimal" min={0} step="0.01" max={saldo} value={f.monto}
              onChange={(x) => { setF({ ...f, monto: x.target.value }); setErr(null); }} />
          </CampoControl>
          <CampoControl etiqueta="Fecha *">
            <input className="ck-input" type="date" max={hoyRD()} value={f.fecha} onChange={(x) => { setF({ ...f, fecha: x.target.value }); setTasa(null); }} />
          </CampoControl>
          <CampoControl etiqueta="Referencia">
            <input className="ck-input" maxLength={120} value={f.referencia} onChange={(x) => setF({ ...f, referencia: x.target.value })} />
          </CampoControl>
        </div>
        <p className={APOYO}>Se paga la compra {l?.compra?.numero} del médico: sale el dinero, se salda «Proveedores» y la liquidación queda pagada cuando no tiene saldo.</p>
        {cambia && !tasa && <p className="ck-tag ck-tag--warn m-0 self-start">La retención de hoy es {l?.tasa_hoy} % (se calculó con {l?.retencion_pct} %): el neto pasaría a {money(cambia.neto)}.</p>}
        {tasa && <p className="ck-tag ck-tag--warn m-0 self-start" role="alert">{tasa}</p>}
        {cat && !cat.origenes.length && <p className="ck-tag ck-tag--warn m-0 self-start">No hay bancos ni cajas activos: créalos en Tesorería.</p>}
        {err && <p className="ck-tag ck-tag--danger m-0 self-start" role="alert">{err}</p>}
      </form>
    </Modal>
  );
}
