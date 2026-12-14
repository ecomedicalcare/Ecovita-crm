import { useEffect, useState } from 'react';
import type { FormaPago, ReciboFila } from '@ecovita/shared';
import { Alternar, Boton, CampoControl, Modal, money } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { CLAVE_CATALOGO, catalogo, pagarRecibos } from '../api';
import { APOYO, CAMPOS } from '../clases';
import { hacer, hoyRD } from '../novedades/comun';

/**
 * Pagar recibos de una quincena aprobada (nom-4, D4–D6). Transferencia y cheque salen de un banco; efectivo, de una
 * caja. La API deja el asiento (Sueldos por pagar contra la caja o el banco, más el impuesto a las transferencias).
 */
const FORMAS = [
  { valor: 'transferencia', etiqueta: 'Transferencia', icono: 'landmark' },
  { valor: 'cheque', etiqueta: 'Cheque', icono: 'file-pen-line' },
  { valor: 'efectivo', etiqueta: 'Efectivo', icono: 'banknote' },
];

export function ModalPago({
  periodo,
  recibos,
  onCerrar,
}: {
  periodo: number;
  recibos: ReciboFila[] | null;
  onCerrar: () => void;
}) {
  const abierto = !!recibos?.length;
  const { datos: cat } = useConsulta(CLAVE_CATALOGO, catalogo, { activa: abierto });
  const [f, setF] = useState({ forma: 'transferencia' as FormaPago, origen: '', referencia: '', fecha: hoyRD() });
  const [err, setErr] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => {
    if (abierto) {
      setF({ forma: 'transferencia', origen: '', referencia: '', fecha: hoyRD() });
      setErr(null);
    }
  }, [abierto]);
  const lista = recibos ?? [];
  const total = lista.reduce((s, r) => s + r.neto, 0);
  const tipo = f.forma === 'efectivo' ? 'caja:' : 'banco:';
  const origenes = (cat?.origenes ?? []).filter((o) => o.valor.startsWith(tipo));
  const guardar = async () => {
    if (!f.origen) {
      setErr(
        f.forma === 'efectivo' ? 'Elige la caja de la que sale el efectivo.' : 'Elige el banco del que sale el pago.',
      );
      return;
    }
    if (f.forma === 'cheque' && !f.referencia.trim()) {
      setErr('Escribe el número del cheque.');
      return;
    }
    setOcupado(true);
    const ok = await hacer(() => pagarRecibos({ periodo, ids: lista.map((r) => r.id), ...f }));
    setOcupado(false);
    if (ok) onCerrar();
  };
  const titulo = lista.length === 1 ? `Pagar a ${lista[0]?.nombre}` : `Pagar ${lista.length} recibos`;
  return (
    <Modal
      abierto={abierto}
      onCerrar={onCerrar}
      icono="hand-coins"
      titulo={titulo}
      subtitulo={`Neto a pagar: ${money(total)}`}
      pie={
        <>
          <Boton onClick={onCerrar}>Cancelar</Boton>
          <Boton variante="primary" icono="check" ocupado={ocupado} onClick={() => void guardar()}>
            Registrar el pago
          </Boton>
        </>
      }
    >
      <form
        className="ck-apilado"
        noValidate
        onSubmit={(x) => {
          x.preventDefault();
          void guardar();
        }}
      >
        <Alternar
          etiqueta="Forma de pago"
          opciones={FORMAS}
          valor={f.forma}
          onCambiar={(v) => {
            setF({ ...f, forma: v as FormaPago, origen: '' });
            setErr(null);
          }}
        />
        <div className={CAMPOS}>
          <CampoControl etiqueta={f.forma === 'efectivo' ? 'Caja *' : 'Banco *'} ancho>
            <select
              className="ck-select w-full"
              value={f.origen}
              aria-invalid={(!!err && !f.origen) || undefined}
              onChange={(x) => {
                setF({ ...f, origen: x.target.value });
                setErr(null);
              }}
            >
              <option value="">{f.forma === 'efectivo' ? 'Elige la caja…' : 'Elige el banco…'}</option>
              {origenes.map((o) => (
                <option key={o.valor} value={o.valor}>
                  {o.nombre} · {money(o.saldo)}
                </option>
              ))}
            </select>
          </CampoControl>
          <CampoControl etiqueta={f.forma === 'cheque' ? 'Número del cheque *' : 'Referencia'}>
            <input
              className="ck-input"
              maxLength={60}
              value={f.referencia}
              aria-invalid={(!!err && f.forma === 'cheque' && !f.referencia.trim()) || undefined}
              onChange={(x) => {
                setF({ ...f, referencia: x.target.value });
                setErr(null);
              }}
            />
          </CampoControl>
          <CampoControl etiqueta="Fecha *">
            <input
              className="ck-input"
              type="date"
              max={hoyRD()}
              value={f.fecha}
              onChange={(x) => setF({ ...f, fecha: x.target.value })}
            />
          </CampoControl>
        </div>
        <p className={APOYO}>
          {f.forma === 'efectivo'
            ? 'Sale de la caja con su asiento contra «Sueldos por pagar».'
            : 'Sale del banco con su asiento contra «Sueldos por pagar». El impuesto a las transferencias y cheques se registra aparte como gasto bancario.'}
        </p>
        {cat && !origenes.length && (
          <p className="ck-tag ck-tag--warn m-0 self-start">
            {f.forma === 'efectivo' ? 'No hay cajas chicas activas' : 'No hay bancos activos'}: créalos en Tesorería.
          </p>
        )}
        {err && (
          <p className="ck-tag ck-tag--danger m-0 self-start" role="alert">
            {err}
          </p>
        )}
      </form>
    </Modal>
  );
}
