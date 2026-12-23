import { useEffect, useState } from 'react';
import type { ConfigHonorarios } from '@ecovita/shared';
import { Boton, Campo, CampoControl, Vacio, Seleccion } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { APOYO, CAMPOS, TITULO } from '../clases';
import { hacer } from '../novedades/comun';
import { CLAVE_CFG_HONORARIOS, cfgHonorarios, guardarCfgHonorarios } from './api';

/**
 * Configuraciones › Nómina y personal › Honorarios (hon-3b2, L11): con qué cuenta de gasto y concepto se registra la
 * compra del médico al aprobar su liquidación, y el día de pago sugerido (el vencimiento de esa compra).
 */
export function CfgHonorarios() {
  const { datos: d, error } = useConsulta(CLAVE_CFG_HONORARIOS, cfgHonorarios);
  const [c, setC] = useState<ConfigHonorarios>({ cuenta_id: null, concepto_id: null, dia_pago: 0 });
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => { if (d) setC(d.config); }, [d]);
  if (error && !d) return <Vacio error icono="lock" titulo="No se pudo abrir la configuración de honorarios" detalle={String(error)} />;
  if (!d) return <div className="eco-esqueleto" aria-busy="true"><i /><i /></div>;
  const guardar = async () => { setOcupado(true); await hacer(() => guardarCfgHonorarios(c)); setOcupado(false); };
  const num = (v: string) => (v ? Number(v) : null);
  return (
    <section className="ck-card ck-apilado p-6 max-sm:p-4" aria-labelledby="cfg-honorarios">
      <div className="flex min-w-0 flex-col gap-2">
        <h2 id="cfg-honorarios" className={TITULO}>Honorarios médicos</h2>
        <p className={APOYO}>Al aprobar una liquidación se registra la compra del médico en Compras con estos datos. Si no elige una cuenta, se usa la del concepto o la cuenta de gastos general.</p>
      </div>
      <div className={CAMPOS}>
        <CampoControl etiqueta="Cuenta de gasto">
          <Seleccion valor={String(c.cuenta_id ?? '')} deshabilitada={!d.editar} onCambiar={(v) => setC({ ...c, cuenta_id: num(v) })} opciones={[{ valor: "", etiqueta: "La del concepto o la general" }, ...d.cuentas.map((k) => ({ valor: String(k.id), etiqueta: <>{k.codigo ? `${k.codigo} · ` : ''}{k.nombre}</> }))]} />
        </CampoControl>
        <CampoControl etiqueta="Concepto de compras">
          <Seleccion valor={String(c.concepto_id ?? '')} deshabilitada={!d.editar} onCambiar={(v) => setC({ ...c, concepto_id: num(v) })} opciones={[{ valor: "", etiqueta: "Sin concepto" }, ...d.conceptos.map((k) => ({ valor: String(k.id), etiqueta: k.nombre }))]} />
        </CampoControl>
        <CampoControl etiqueta="Día de pago sugerido">
          <Campo claseEntrada="tabular-nums" type="number" inputMode="numeric" min={0} max={31} value={c.dia_pago} disabled={!d.editar}
            onChange={(x) => setC({ ...c, dia_pago: Math.max(0, Math.min(31, Math.trunc(Number(x.target.value) || 0))) })} />
        </CampoControl>
      </div>
      <p className={APOYO}>El día de pago es el vencimiento de la compra (0 = sin vencimiento). Si el mes es más corto, vence el último día.</p>
      {d.editar ? <div className="flex flex-wrap justify-end gap-2"><Boton variante="primary" icono="check" ocupado={ocupado} onClick={() => void guardar()}>Guardar</Boton></div>
        : <p className={APOYO}>Solo quien gestiona los honorarios puede cambiar esto.</p>}
    </section>
  );
}
