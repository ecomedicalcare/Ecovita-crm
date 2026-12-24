import { useEffect, useState } from 'react';
import { ajusteLiqSchema, objecionLiqSchema, resolverObjecionSchema, type LineaLiqHonorario, type ParteLiquidada } from '@ecovita/shared';
import { Alternar, Boton, Campo, CampoControl, Modal, toast, Seleccion, Apilado, CampoArea, useCambios, useErrores } from '@/kit';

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
  const cambios = useCambios(f, !!abierta);
  const e = useErrores();
  useEffect(() => { if (abierta) setF({ monto: '', motivo: '', estudio: '', estado: 'se_mantiene' }); }, [abierta]);
  if (!abierta) return null;
  const servicios = [...new Set(partes.map((p) => p.servicio))].sort();
  const monto = f.monto.trim() === '' ? NaN : Number(f.monto);
  const guardar = async () => {
    if (ocupado) return;
    const id = abierta.liquidacion_id;
    const x = abierta.modo === 'ajuste' ? ajusteLiqSchema.safeParse({ liquidacion_id: id, monto, motivo: f.motivo })
      : abierta.modo === 'objecion' ? objecionLiqSchema.safeParse({ liquidacion_id: id, estudio: f.estudio, motivo: f.motivo })
      : resolverObjecionSchema.safeParse({ id: abierta.objecion!.id, estado: f.estado, resolucion: f.motivo, monto: f.estado === 'ajustada' ? (Number.isNaN(monto) ? null : monto) : null });
    const d = e.validar<unknown>(x);
    if (!d) return;
    setOcupado(true);
    try {
      const r = abierta.modo === 'ajuste' ? await ajusteLiquidacion(d as never) : abierta.modo === 'objecion' ? await objecionLiquidacion(d as never)
        : await resolverObjecion(d as never);
      toast('ok', r.mensaje); onCerrar();
    } catch (e) { toast('error', (e as Error).message); } finally { setOcupado(false); }
  };
  const conMonto = abierta.modo === 'ajuste' || (abierta.modo === 'resolver' && f.estado === 'ajustada');
  return (
    <Modal abierto onCerrar={onCerrar} antesDeCerrar={cambios.preguntar} icono={abierta.modo === 'ajuste' ? 'plus' : 'message-square-quote'} titulo={TITULO[abierta.modo]}
      pie={<><Boton onClick={cambios.cerrarCon(onCerrar)}>Cancelar</Boton><Boton variante="primary" icono="save" ocupado={ocupado} onClick={() => void guardar()}>Guardar</Boton></>}>
      <Apilado como="form" noValidate onSubmit={(e) => { e.preventDefault(); void guardar(); }}>
        <p className={APOYO}>{abierta.modo === 'ajuste' ? 'Use un monto negativo para descontar. Sale en el PDF y en la bitácora.'
          : abierta.modo === 'objecion' ? 'Anote lo que el médico no reconoce. La liquidación no se aprueba hasta resolverla.'
          : `«${abierta.objecion?.motivo}». Si se ajusta, el monto entra como ajuste manual.`}</p>
        {abierta.modo === 'resolver' && <Alternar className="self-start" etiqueta="Cómo se resolvió" opciones={RESOLVER} valor={f.estado} onCambiar={(v) => setF({ ...f, estado: v })} />}
        <div className={CAMPOS}>
          {abierta.modo === 'objecion' && <CampoControl etiqueta="Estudio que objeta" {...e.para('estudio')}><Seleccion valor={f.estudio} onCambiar={(v) => setF({ ...f, estudio: v })} opciones={[{ valor: "", etiqueta: "Toda la liquidación" }, ...servicios.map((s) => ({ valor: String(s), etiqueta: s }))]} /></CampoControl>}
          {conMonto && <CampoControl etiqueta="Monto (RD$) *" {...e.para('monto')}><Campo type="number" inputMode="decimal" step="0.01" value={f.monto}
            onChange={(e) => setF({ ...f, monto: e.target.value })} /></CampoControl>}
        </div>
        <CampoControl etiqueta={abierta.modo === 'resolver' ? 'Cómo se resolvió *' : 'Motivo *'} {...e.para(abierta.modo === 'resolver' ? 'resolucion' : 'motivo')}>
          <CampoArea rows={3} maxLength={500} value={f.motivo} onChange={(e) => setF({ ...f, motivo: e.target.value })} /></CampoControl>
      </Apilado>
    </Modal>
  );
}
