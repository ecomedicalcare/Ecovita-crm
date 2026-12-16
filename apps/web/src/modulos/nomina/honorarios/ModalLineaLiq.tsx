import { useEffect, useState } from 'react';
import { ajusteLiqSchema, objecionLiqSchema, resolverObjecionSchema, type LineaLiqHonorario, type ParteLiquidada } from '@ecovita/shared';
import { Alternar, Boton, Modal, toast } from '@/kit';
import { Campo } from '../ficha/FormDatos';
import { APOYO, CAMPOS } from '../clases';
import { ajusteLiquidacion, objecionLiquidacion, resolverObjecion } from './api';

/**
 * Ajuste manual (L7), objeción del médico (L6) y su resolución, en una sola ventana. El ajuste lleva monto (más o menos)
 * y motivo; la objeción, el estudio que objeta (opcional) y el motivo; al resolverla, se mantiene o se ajusta.
 */
export type LineaAbierta = { modo: 'ajuste' | 'objecion' | 'resolver'; liquidacion_id: number; objecion?: LineaLiqHonorario };
const TITULO = { ajuste: 'Ajuste manual', objecion: 'Objeción del médico', resolver: 'Resolver la objeción' } as const;
const RESOLVER = [{ valor: 'se_mantiene', etiqueta: 'Se mantiene' }, { valor: 'ajustada', etiqueta: 'Se ajusta' }];

export function ModalLineaLiq({ abierta, partes, onCerrar }: { abierta: LineaAbierta | null; partes: ParteLiquidada[]; onCerrar: () => void }) {
  const [f, setF] = useState({ monto: '', motivo: '', estudio: '', estado: 'se_mantiene' });
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => { if (abierta) setF({ monto: '', motivo: '', estudio: '', estado: 'se_mantiene' }); }, [abierta]);
  if (!abierta) return null;
  const servicios = [...new Set(partes.map((p) => p.servicio))].sort();
  const monto = f.monto.trim() === '' ? NaN : Number(f.monto);
  const guardar = async () => {
    const id = abierta.liquidacion_id;
    const x = abierta.modo === 'ajuste' ? ajusteLiqSchema.safeParse({ liquidacion_id: id, monto, motivo: f.motivo })
      : abierta.modo === 'objecion' ? objecionLiqSchema.safeParse({ liquidacion_id: id, estudio: f.estudio, motivo: f.motivo })
      : resolverObjecionSchema.safeParse({ id: abierta.objecion!.id, estado: f.estado, resolucion: f.motivo, monto: f.estado === 'ajustada' ? (Number.isNaN(monto) ? null : monto) : null });
    if (!x.success) { toast('error', x.error.issues[0]!.message); return; }
    setOcupado(true);
    try {
      const r = abierta.modo === 'ajuste' ? await ajusteLiquidacion(x.data as never) : abierta.modo === 'objecion' ? await objecionLiquidacion(x.data as never)
        : await resolverObjecion(x.data as never);
      toast('ok', r.mensaje); onCerrar();
    } catch (e) { toast('error', (e as Error).message); } finally { setOcupado(false); }
  };
  const conMonto = abierta.modo === 'ajuste' || (abierta.modo === 'resolver' && f.estado === 'ajustada');
  return (
    <Modal abierto onCerrar={onCerrar} icono={abierta.modo === 'ajuste' ? 'plus' : 'message-square-quote'} titulo={TITULO[abierta.modo]}
      pie={<><Boton onClick={onCerrar}>Cancelar</Boton><Boton variante="primary" icono="save" ocupado={ocupado} onClick={() => void guardar()}>Guardar</Boton></>}>
      <form className="ck-apilado" noValidate onSubmit={(e) => { e.preventDefault(); void guardar(); }}>
        <p className={APOYO}>{abierta.modo === 'ajuste' ? 'Use un monto negativo para descontar. Sale en el PDF y en la bitácora.'
          : abierta.modo === 'objecion' ? 'Anote lo que el médico no reconoce. La liquidación no se aprueba hasta resolverla.'
          : `«${abierta.objecion?.motivo}». Si se ajusta, el monto entra como ajuste manual.`}</p>
        {abierta.modo === 'resolver' && <Alternar className="self-start" etiqueta="Cómo se resolvió" opciones={RESOLVER} valor={f.estado} onCambiar={(v) => setF({ ...f, estado: v })} />}
        <div className={CAMPOS}>
          {abierta.modo === 'objecion' && <Campo etiqueta="Estudio que objeta"><select className="ck-select w-full" value={f.estudio} onChange={(e) => setF({ ...f, estudio: e.target.value })}>
            <option value="">Toda la liquidación</option>{servicios.map((s) => <option key={s} value={s}>{s}</option>)}</select></Campo>}
          {conMonto && <Campo etiqueta="Monto (RD$) *"><input className="ck-input" type="number" inputMode="decimal" step="0.01" value={f.monto}
            onChange={(e) => setF({ ...f, monto: e.target.value })} /></Campo>}
        </div>
        <Campo etiqueta={abierta.modo === 'resolver' ? 'Cómo se resolvió *' : 'Motivo *'}>
          <textarea className="ck-input" rows={3} maxLength={500} value={f.motivo} onChange={(e) => setF({ ...f, motivo: e.target.value })} /></Campo>
      </form>
    </Modal>
  );
}
