import { useEffect, useState } from 'react';
import type { PrestamoDetalle } from '@ecovita/shared';
import { Boton, Campo, CampoControl, Modal, money, Seleccion, Apilado } from '@/kit';
import { Aviso } from '@/components/ecognia/Bloques';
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
    if (ocupado) return;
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
      <Apilado como="form" noValidate onSubmit={(x) => { x.preventDefault(); void guardar(); }}>
        <div className={CAMPOS}>
          <CampoControl etiqueta={sale ? 'Sale de *' : 'Entra en *'} ancho><Seleccion valor={f.origen} aria-invalid={(!!err && !f.origen) || undefined} onCambiar={(v) => { setF({ ...f, origen: v }); setErr(null); }} opciones={[{ valor: "", etiqueta: "Elige la caja o el banco…" }, ...(cat?.origenes ?? []).map((o) => ({ valor: String(o.valor), etiqueta: <>{o.nombre} · {money(o.saldo)}</> }))]} /></CampoControl>
          <CampoControl etiqueta="Fecha *"><Campo type="date" max={hoyRD()} value={f.fecha} onChange={(x) => setF({ ...f, fecha: x.target.value })} /></CampoControl>
          {!sale && <CampoControl etiqueta="Monto *"><Campo claseEntrada="tabular-nums" type="number" inputMode="decimal" min={0} step="0.01" readOnly={modo === 'saldar'}
            value={f.monto} onChange={(x) => { setF({ ...f, monto: x.target.value }); setErr(null); }} /></CampoControl>}
          {!sale && <CampoControl etiqueta="Nota" ancho><Campo maxLength={200} value={f.nota} onChange={(x) => setF({ ...f, nota: x.target.value })} /></CampoControl>}
        </div>
        <p className={APOYO}>{sale ? 'Se descuenta de la caja o el banco y se crea el asiento: Debe «Cuentas por cobrar a empleados», Haber la caja o el banco.'
          : 'El abono baja primero las últimas cuotas. Entra a la caja o el banco con su asiento contra «Cuentas por cobrar a empleados».'}</p>
        {cat && !cat.origenes.length && <Aviso tono="aviso">No hay cajas ni bancos activos: créalos en Tesorería.</Aviso>}
        {err && <Aviso tono="peligro">{err}</Aviso>}
      </Apilado>
    </Modal>
  );
}
