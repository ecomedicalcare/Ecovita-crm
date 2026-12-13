import { useEffect, useState } from 'react';
import type { PrestamoDetalle } from '@ecovita/shared';
import { Boton, CampoControl, Modal, money } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { CLAVE_CATALOGO, abonar, catalogo, desembolsar } from '../api';
import { APOYO, CAMPOS } from '../clases';
import { hacer, hoyRD } from '../novedades/comun';

/**
 * Dinero de un préstamo por Tesorería (nom-2, D6): desembolsar (sale de una caja chica o un banco) o abonar fuera de nómina
 * («Saldar» trae el saldo completo). La API mueve la caja o el banco y deja el asiento con «Cuentas por cobrar a empleados».
 */
type Modo = 'desembolso' | 'abono' | 'saldar';

export function ModalDinero({ p, modo, onCerrar }: { p: PrestamoDetalle; modo: Modo | null; onCerrar: () => void }) {
  const { datos: cat } = useConsulta(CLAVE_CATALOGO, catalogo, { activa: !!modo });
  const [f, setF] = useState({ origen: '', fecha: hoyRD(), monto: '', nota: '' });
  const [err, setErr] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => { if (modo) { setF({ origen: '', fecha: hoyRD(), monto: modo === 'saldar' ? String(p.saldo) : '', nota: modo === 'saldar' ? 'Saldo completo' : '' }); setErr(null); } }, [modo, p.saldo]);
  const sale = modo === 'desembolso';
  const guardar = async () => {
    const monto = Number(f.monto);
    if (!f.origen) { setErr(sale ? 'Elige de qué caja o banco sale el dinero.' : 'Elige en qué caja o banco entra el abono.'); return; }
    if (!sale && !(monto > 0)) { setErr('Escribe el monto del abono.'); return; }
    if (!sale && monto > p.saldo + 0.004) { setErr(`El abono no puede pasar del saldo (${money(p.saldo)}).`); return; }
    setOcupado(true);
    const ok = await hacer(() => (sale ? desembolsar({ id: p.id, origen: f.origen, fecha: f.fecha }) : abonar({ id: p.id, origen: f.origen, fecha: f.fecha, monto, nota: f.nota })));
    setOcupado(false);
    if (ok) onCerrar();
  };
  const titulo = sale ? `Desembolsar ${money(p.monto)}` : modo === 'saldar' ? `Saldar ${money(p.saldo)}` : 'Registrar un abono';
  return (
    <Modal abierto={!!modo} onCerrar={onCerrar} icono={sale ? 'arrow-up-from-line' : 'arrow-down-to-line'} titulo={titulo} subtitulo={p.empleado}
      pie={<><Boton onClick={onCerrar}>Cancelar</Boton><Boton variante="primary" icono="check" ocupado={ocupado} onClick={() => void guardar()}>{sale ? 'Desembolsar' : 'Registrar'}</Boton></>}>
      <form className="ck-apilado" noValidate onSubmit={(x) => { x.preventDefault(); void guardar(); }}>
        <div className={CAMPOS}>
          <CampoControl etiqueta={sale ? 'Sale de *' : 'Entra en *'} ancho><select className="ck-select w-full" value={f.origen} aria-invalid={(!!err && !f.origen) || undefined}
            onChange={(x) => { setF({ ...f, origen: x.target.value }); setErr(null); }}>
            <option value="">Elige la caja o el banco…</option>
            {cat?.origenes.map((o) => <option key={o.valor} value={o.valor}>{o.nombre} · {money(o.saldo)}</option>)}</select></CampoControl>
          <CampoControl etiqueta="Fecha *"><input className="ck-input" type="date" max={hoyRD()} value={f.fecha} onChange={(x) => setF({ ...f, fecha: x.target.value })} /></CampoControl>
          {!sale && <CampoControl etiqueta="Monto *"><input className="ck-input tabular-nums" type="number" inputMode="decimal" min={0} step="0.01" readOnly={modo === 'saldar'}
            value={f.monto} onChange={(x) => { setF({ ...f, monto: x.target.value }); setErr(null); }} /></CampoControl>}
          {!sale && <CampoControl etiqueta="Nota" ancho><input className="ck-input" maxLength={200} value={f.nota} onChange={(x) => setF({ ...f, nota: x.target.value })} /></CampoControl>}
        </div>
        <p className={APOYO}>{sale ? 'Se descuenta de la caja o el banco y se crea el asiento: Debe «Cuentas por cobrar a empleados», Haber la caja o el banco.'
          : 'El abono baja primero las últimas cuotas. Entra a la caja o el banco con su asiento contra «Cuentas por cobrar a empleados».'}</p>
        {cat && !cat.origenes.length && <p className="ck-tag ck-tag--warn m-0 self-start">No hay cajas ni bancos activos: créalos en Tesorería.</p>}
        {err && <p className="ck-tag ck-tag--danger m-0 self-start" role="alert">{err}</p>}
      </form>
    </Modal>
  );
}
