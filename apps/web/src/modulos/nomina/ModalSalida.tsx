import { useEffect, useState } from 'react';
import { CAUSAS_SALIDA, NOMBRE_CAUSA, salidaSchema, type CausaSalida, type DetalleLiquidacion } from '@ecovita/shared';
import { Boton, Campo, CampoControl, Modal, Seleccion, Apilado, useErrores, useCambios } from '@/kit';
import { Aviso } from '@/components/ecognia/Bloques';
import { Casilla } from '@/components/ecognia/Chips';
import { guardarSalida } from './api';
import { APOYO, CAMPOS } from './clases';
import { hacer, hoyRD } from './novedades/comun';

/**
 * Registrar la salida (nom-8, D1 de docs/propuesta-nom-salidas.md, Carlos 15-dic-2026): la causa, el aviso y el último
 * día. Al guardar se calcula la liquidación y se abre; el empleado queda de baja cuando se aprueba. Con `actual` se
 * corrigen los datos de una liquidación que todavía no se aprueba.
 */
export interface SalidaDe { empleado: number; nombre: string; periodo?: number; actual?: DetalleLiquidacion }
type Form = { causa: CausaSalida; aviso: string; salida: string; preaviso_dado: boolean; pactado: string; nota_pactado: string; motivo: string };
const AYUDA: Record<CausaSalida, string> = {
  desahucio: 'Se paga el preaviso (si no lo trabajó) y la cesantía, además de lo adquirido. Se comunica a Trabajo en 3 días (art. 77).',
  renuncia: 'Se paga lo adquirido: salario pendiente, vacaciones y regalía. Sin preaviso ni cesantía.',
  despido: 'Despido con causa: se paga lo adquirido. Se comunica a Trabajo en 48 horas (art. 91).',
  dimision: 'Renuncia por falta del empleador: se paga como un desahucio. La comunica el trabajador a Trabajo en 48 horas (art. 100).',
  mutuo: 'Lo adquirido más el monto que se pacte. El preaviso y la cesantía de ley se muestran como referencia.',
};
const deActual = (a: DetalleLiquidacion): Form => ({ causa: a.causa, aviso: a.aviso, salida: a.salida, preaviso_dado: a.preavisoDado,
  pactado: a.pactado === null ? '' : String(a.pactado), nota_pactado: a.notaPactado ?? '', motivo: a.motivo });

export function ModalSalida({ de, onCerrar, onListo }: { de: SalidaDe | null; onCerrar: () => void; onListo: (periodo: number) => void }) {
  const [f, setF] = useState<Form>({ causa: 'desahucio', aviso: hoyRD(), salida: hoyRD(), preaviso_dado: false, pactado: '', nota_pactado: '', motivo: '' });
  const [err, setErr] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => {
    if (!de) return;
    setF(de.actual ? deActual(de.actual) : { causa: 'desahucio', aviso: hoyRD(), salida: hoyRD(), preaviso_dado: false, pactado: '', nota_pactado: '', motivo: '' });
    setErr(null); e.limpiar();
  }, [de]); // eslint-disable-line react-hooks/exhaustive-deps
  const pon = (x: Partial<Form>) => { setF((v) => ({ ...v, ...x })); setErr(null); };
  const e = useErrores(() => salidaSchema.safeParse({ id: de?.periodo, empleado: de?.empleado ?? 0, ...f, pactado: f.causa === 'mutuo' && f.pactado ? Number(f.pactado) : null }));
  const cambios = useCambios(f, !!de);
  const guardar = async () => {
    if (ocupado) return;
    if (!de) return;
    const d = e.validar();
    if (!d) return;
    setOcupado(true);
    let id = 0;
    const ok = await hacer(async () => { const x = await guardarSalida(d); id = x.id ?? 0; return x; });
    setOcupado(false);
    if (ok && id) onListo(id);
  };
  const preaviso = f.causa === 'desahucio' || f.causa === 'renuncia';
  return (
    <Modal abierto={!!de} onCerrar={onCerrar} antesDeCerrar={cambios.preguntar} tamano="lg" icono="door-open" titulo={de ? `${de.actual ? 'Corregir la salida' : 'Registrar la salida'} de ${de.nombre}` : 'Registrar la salida'}
      subtitulo="Se calcula la liquidación; queda de baja cuando otra persona la aprueba."
      pie={<><Boton onClick={cambios.cerrarCon(onCerrar)}>Cancelar</Boton><Boton variante="primary" icono="calculator" ocupado={ocupado} onClick={() => void guardar()}>Calcular la liquidación</Boton></>}>
      <Apilado como="form" noValidate onSubmit={(x) => { x.preventDefault(); void guardar(); }}>
        <div className={CAMPOS}>
          <CampoControl etiqueta="Causa *" ancho ayuda={AYUDA[f.causa]} {...e.para('causa')}>
            <Seleccion valor={f.causa} onCambiar={(v) => pon({ causa: v as CausaSalida })} opciones={[...CAUSAS_SALIDA.map((c) => ({ valor: String(c), etiqueta: NOMBRE_CAUSA[c] }))]} /></CampoControl>
          <CampoControl etiqueta="Fecha del aviso *" ayuda="Cuando se comunicó la terminación." {...e.para('aviso')}><Campo type="date"  value={f.aviso}
            onChange={(x) => pon({ aviso: x.target.value, salida: f.salida < x.target.value ? x.target.value : f.salida })} /></CampoControl>
          <CampoControl etiqueta="Último día trabajado *" {...e.para('salida')}><Campo type="date"  min={f.aviso} value={f.salida} onChange={(x) => pon({ salida: x.target.value })} /></CampoControl>
          {f.causa === 'mutuo' && <>
            <CampoControl etiqueta="Monto pactado (RD$)" {...e.para('pactado')}><Campo type="number" inputMode="decimal" min={0} step="0.01" claseEntrada="tabular-nums" value={f.pactado}
              onChange={(x) => pon({ pactado: x.target.value })} /></CampoControl>
            <CampoControl etiqueta="Qué se pactó" ayuda="Obligatorio si hay monto (mínimo 10 letras)." {...e.para('nota_pactado')}><Campo maxLength={500} value={f.nota_pactado}
              onChange={(x) => pon({ nota_pactado: x.target.value })} /></CampoControl>
          </>}
          <CampoControl etiqueta="Motivo *" ancho {...e.para('motivo')}><Campo maxLength={300} placeholder="Reducción de personal, mejor oferta, falta grave…" value={f.motivo}
            onChange={(x) => pon({ motivo: x.target.value })} /></CampoControl>
        </div>
        {preaviso && <Casilla checked={f.preaviso_dado} onCheckedChange={(v) => pon({ preaviso_dado: v === true })}
          etiqueta={f.causa === 'desahucio' ? 'Trabajó el preaviso' : 'Avisó con tiempo a la clínica'}
          ayuda={f.causa === 'desahucio' ? 'Si trabajó los días del preaviso, no se le pagan.' : 'Si no avisó, se anota en la liquidación y no se le descuenta (D3).'} />}
        <p className={APOYO}>Los préstamos pendientes se cobran solo de lo adquirido; el preaviso y la cesantía se pagan completos (D4).</p>
        {(err ?? e.general(["aviso", "causa", "motivo", "nota_pactado", "pactado", "salida"])) && <Aviso tono="peligro">{err ?? e.general(["aviso", "causa", "motivo", "nota_pactado", "pactado", "salida"])}</Aviso>}
      </Apilado>
    </Modal>
  );
}
