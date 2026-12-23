import { useEffect, useState } from 'react';
import { errorNcfMedico, type DetalleLiqHonorario } from '@ecovita/shared';
import { Boton, Campo, CampoControl, Modal, money, toast, Apilado } from '@/kit';
import { Aviso } from '@/components/ecognia/Bloques';
import { ErrorApi } from '@/lib/api';
import { APOYO, CAMPOS } from '../clases';
import { aprobarLiquidacion } from './api';

/**
 * Aprobar una liquidación (hon-3b, L9 y L10). Si el médico emite su comprobante, se escribe su NCF (B01 o E31); si no,
 * la clínica genera un B11. Al aprobar se crea la compra del médico con su asiento: ya no se puede corregir.
 */
export function ModalAprobarLiq({ l, onCerrar }: { l: DetalleLiqHonorario | null; onCerrar: () => void }) {
  const [ncf, setNcf] = useState('');
  const [dup, setDup] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => { if (l) { setNcf(''); setDup(false); setErr(null); } }, [l]);
  const emite = !!l?.emite_comprobante;
  const aprobar = async () => {
    if (!l) return;
    const e = emite ? errorNcfMedico(ncf) : null;
    if (e) { setErr(e); return; }
    setOcupado(true);
    try {
      toast('ok', (await aprobarLiquidacion({ id: l.id, ...(emite ? { ncf: ncf.replace(/\s+/g, '').toUpperCase() } : {}), ...(dup ? { confirmar_duplicado: true } : {}) })).mensaje);
      onCerrar();
    } catch (x) {
      setErr((x as Error).message);
      if (x instanceof ErrorApi && x.codigo === 'duplicado') setDup(false);
    }
    setOcupado(false);
  };
  return (
    <Modal abierto={!!l} onCerrar={onCerrar} icono="check" titulo={l ? `Aprobar ${l.numero}` : ''}
      subtitulo={l ? `${l.medico} · ${money(l.neto)} neto` : ''}
      pie={<><Boton onClick={onCerrar}>Cancelar</Boton>
        <Boton variante="primary" icono="check" ocupado={ocupado} onClick={() => void aprobar()}>Aprobar</Boton></>}>
      <Apilado como="form" noValidate onSubmit={(x) => { x.preventDefault(); void aprobar(); }}>
        {emite ? <div className={CAMPOS}>
          <CampoControl etiqueta="NCF del médico *" ancho>
            <Campo claseEntrada="uppercase" inputMode="text" autoComplete="off" maxLength={13} placeholder="B0100000001" value={ncf}
              aria-invalid={!!err || undefined} onChange={(x) => { setNcf(x.target.value); setErr(null); }} />
          </CampoControl>
        </div> : <p className={APOYO}>{l?.persona === 'sociedad' ? 'Una sociedad emite su propio comprobante: márquelo en su acuerdo antes de aprobar.'
          : 'El médico no emite comprobante: la clínica genera un B11 (proveedor informal) con su cédula, de la secuencia de Fiscal › NCF.'}</p>}
        <p className={APOYO}>Al aprobar se registra la compra del médico en Compras, con su asiento (gasto de honorarios contra proveedores e ISR retenido).
          Después ya no se puede corregir: se paga o se anula.</p>
        {emite && err?.includes('ya está en la compra') && <label className="flex items-center gap-2 text-sm pointer-coarse:min-h-12">
          <input type="checkbox" className="ck-check" checked={dup} onChange={(x) => setDup(x.target.checked)} /> Aprobar aunque se repita</label>}
        {err && <Aviso tono="peligro">{err}</Aviso>}
      </Apilado>
    </Modal>
  );
}
