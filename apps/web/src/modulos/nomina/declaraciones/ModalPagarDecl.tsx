import { useEffect, useState } from 'react';
import { NOMBRE_DECL, type FilaDeclaracion } from '@ecovita/shared';
import { Boton, CampoControl, Modal, money } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { CLAVE_CATALOGO, catalogo, pagarDecl } from '../api';
import { APOYO, CAMPOS } from '../clases';
import { hacer, hoyRD } from '../novedades/comun';
import { nombrePeriodo } from './Declaraciones';

/**
 * Pago de la TSS o del IR-3 (nom-7d, D7): sale de un banco o una caja con su asiento contra lo que quedó por pagar al
 * aprobar las quincenas. Desde un banco se suma el impuesto a las transferencias como gasto bancario.
 */
export function ModalPagarDecl({ fila, onCerrar }: { fila: FilaDeclaracion | null; onCerrar: () => void }) {
  const { datos: cat } = useConsulta(CLAVE_CATALOGO, catalogo, { activa: !!fila });
  const [f, setF] = useState({ origen: '', referencia: '', fecha: hoyRD() });
  const [err, setErr] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => { if (fila) { setF({ origen: '', referencia: '', fecha: hoyRD() }); setErr(null); } }, [fila]);
  const guardar = async () => {
    if (!fila) return;
    if (!f.origen) { setErr('Elige de dónde sale el dinero.'); return; }
    setOcupado(true);
    const ok = await hacer(() => pagarDecl({ tipo: fila.tipo, periodo: fila.periodo, ...f }));
    setOcupado(false);
    if (ok) onCerrar();
  };
  return (
    <Modal abierto={!!fila} onCerrar={onCerrar} icono="hand-coins" titulo={fila ? `Pagar ${NOMBRE_DECL[fila.tipo]}` : ''}
      subtitulo={fila ? `${nombrePeriodo(fila)} · ${money(fila.monto)}` : ''}
      pie={<><Boton onClick={onCerrar}>Cancelar</Boton>
        <Boton variante="primary" icono="check" ocupado={ocupado} onClick={() => void guardar()}>Registrar el pago</Boton></>}>
      <form className="ck-apilado" noValidate onSubmit={(x) => { x.preventDefault(); void guardar(); }}>
        <div className={CAMPOS}>
          <CampoControl etiqueta="Sale de *" ancho>
            <select className="ck-select w-full" value={f.origen} aria-invalid={!!err || undefined}
              onChange={(x) => { setF({ ...f, origen: x.target.value }); setErr(null); }}>
              <option value="">Elige el banco o la caja…</option>
              {(cat?.origenes ?? []).map((o) => <option key={o.valor} value={o.valor}>{o.nombre} · {money(o.saldo)}</option>)}
            </select>
          </CampoControl>
          <CampoControl etiqueta="Referencia">
            <input className="ck-input" maxLength={40} value={f.referencia} onChange={(x) => setF({ ...f, referencia: x.target.value })} />
          </CampoControl>
          <CampoControl etiqueta="Fecha *">
            <input className="ck-input" type="date" max={hoyRD()} value={f.fecha} onChange={(x) => setF({ ...f, fecha: x.target.value })} />
          </CampoControl>
        </div>
        <p className={APOYO}>{fila?.tipo === 'ir3' ? 'El asiento salda «ISR retenido por pagar».' : fila?.tipo === 'ir17' ? 'El asiento salda el ISR retenido de Compras. Quien aprobó una liquidación de honorarios del mes tampoco lo paga.' : 'El asiento salda «TSS por pagar» e «INFOTEP por pagar» (la TSS recauda el INFOTEP).'} Quien presentó la declaración no la paga.</p>
        {cat && !cat.origenes.length && <p className="ck-tag ck-tag--warn m-0 self-start">No hay bancos ni cajas activos: créalos en Tesorería.</p>}
        {err && <p className="ck-tag ck-tag--danger m-0 self-start" role="alert">{err}</p>}
      </form>
    </Modal>
  );
}
