import { useEffect, useState } from 'react';
import { NOMBRE_DECL, type FilaDeclaracion } from '@ecovita/shared';
import { Boton, CampoControl, Modal } from '@/kit';
import { presentarDecl } from '../api';
import { APOYO, CAMPOS } from '../clases';
import { hacer, hoyRD } from '../novedades/comun';
import { nombrePeriodo } from './Declaraciones';

/** Marcar presentada una declaración (nom-7d) con el número que da el SUIR+, la Oficina Virtual o el SIRLA. */
export function ModalPresentar({ fila, onCerrar }: { fila: FilaDeclaracion | null; onCerrar: () => void }) {
  const [f, setF] = useState({ confirmacion: '', fecha: hoyRD() });
  const [err, setErr] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => { if (fila) { setF({ confirmacion: '', fecha: hoyRD() }); setErr(null); } }, [fila]);
  const guardar = async () => {
    if (!fila) return;
    if (f.confirmacion.trim().length < 3) { setErr('Escribe el número de confirmación.'); return; }
    setOcupado(true);
    const ok = await hacer(() => presentarDecl({ tipo: fila.tipo, periodo: fila.periodo, ...f }));
    setOcupado(false);
    if (ok) onCerrar();
  };
  return (
    <Modal abierto={!!fila} onCerrar={onCerrar} icono="stamp" titulo={fila ? `Presentar ${NOMBRE_DECL[fila.tipo]}` : ''}
      subtitulo={fila ? nombrePeriodo(fila) : ''}
      pie={<><Boton onClick={onCerrar}>Cancelar</Boton>
        <Boton variante="primary" icono="check" ocupado={ocupado} onClick={() => void guardar()}>Marcar presentada</Boton></>}>
      <form className="ck-apilado" noValidate onSubmit={(x) => { x.preventDefault(); void guardar(); }}>
        <div className={CAMPOS}>
          <CampoControl etiqueta="Número de confirmación *" ancho>
            <input className="ck-input" maxLength={40} value={f.confirmacion} aria-invalid={!!err || undefined}
              onChange={(x) => { setF({ ...f, confirmacion: x.target.value }); setErr(null); }} />
          </CampoControl>
          <CampoControl etiqueta="Fecha *">
            <input className="ck-input" type="date" max={hoyRD()} value={f.fecha} onChange={(x) => setF({ ...f, fecha: x.target.value })} />
          </CampoControl>
        </div>
        <p className={APOYO}>{fila?.tipo === 'ir3' ? 'El IR-3 se presenta en la Oficina Virtual de la DGII; el total retenido es el de esta fila.'
          : fila?.tipo === 'ir17' ? 'El IR-17 se presenta en la Oficina Virtual de la DGII con el resumen por concepto; el total retenido queda fijo al presentarlo.' : 'Usa el número que da el portal al recibir el archivo.'}</p>
        {err && <p className="ck-tag ck-tag--danger m-0 self-start" role="alert">{err}</p>}
      </form>
    </Modal>
  );
}
