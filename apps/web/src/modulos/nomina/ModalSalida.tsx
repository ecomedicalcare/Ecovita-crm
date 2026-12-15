import { useEffect, useState } from 'react';
import { CAUSAS_SALIDA, NOMBRE_CAUSA, salidaSchema, type CausaSalida, type DetalleLiquidacion } from '@ecovita/shared';
import { Boton, CampoControl, Modal } from '@/kit';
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
    setErr(null);
  }, [de]);
  const pon = (x: Partial<Form>) => { setF((v) => ({ ...v, ...x })); setErr(null); };
  const guardar = async () => {
    if (!de) return;
    const r = salidaSchema.safeParse({ id: de.periodo, empleado: de.empleado, ...f, pactado: f.causa === 'mutuo' && f.pactado ? Number(f.pactado) : null });
    if (!r.success) { setErr(r.error.issues[0]!.message); return; }
    setOcupado(true);
    let id = 0;
    const ok = await hacer(async () => { const x = await guardarSalida(r.data); id = x.id ?? 0; return x; });
    setOcupado(false);
    if (ok && id) onListo(id);
  };
  const preaviso = f.causa === 'desahucio' || f.causa === 'renuncia';
  return (
    <Modal abierto={!!de} onCerrar={onCerrar} tamano="lg" icono="door-open" titulo={de ? `${de.actual ? 'Corregir la salida' : 'Registrar la salida'} de ${de.nombre}` : 'Registrar la salida'}
      subtitulo="Se calcula la liquidación; queda de baja cuando otra persona la aprueba."
      pie={<><Boton onClick={onCerrar}>Cancelar</Boton><Boton variante="primary" icono="calculator" ocupado={ocupado} onClick={() => void guardar()}>Calcular la liquidación</Boton></>}>
      <form className="ck-apilado" noValidate onSubmit={(x) => { x.preventDefault(); void guardar(); }}>
        <div className={CAMPOS}>
          <CampoControl etiqueta="Causa *" ancho ayuda={AYUDA[f.causa]}>
            <select className="ck-select w-full" value={f.causa} onChange={(x) => pon({ causa: x.target.value as CausaSalida })}>
              {CAUSAS_SALIDA.map((c) => <option key={c} value={c}>{NOMBRE_CAUSA[c]}</option>)}</select></CampoControl>
          <CampoControl etiqueta="Fecha del aviso *" ayuda="Cuando se comunicó la terminación."><input type="date" className="ck-input" value={f.aviso}
            onChange={(x) => pon({ aviso: x.target.value, salida: f.salida < x.target.value ? x.target.value : f.salida })} /></CampoControl>
          <CampoControl etiqueta="Último día trabajado *"><input type="date" className="ck-input" min={f.aviso} value={f.salida} onChange={(x) => pon({ salida: x.target.value })} /></CampoControl>
          {f.causa === 'mutuo' && <>
            <CampoControl etiqueta="Monto pactado (RD$)"><input type="number" inputMode="decimal" min={0} step="0.01" className="ck-input tabular-nums" value={f.pactado}
              onChange={(x) => pon({ pactado: x.target.value })} /></CampoControl>
            <CampoControl etiqueta="Qué se pactó" ayuda="Obligatorio si hay monto (mínimo 10 letras)."><input className="ck-input" maxLength={500} value={f.nota_pactado}
              onChange={(x) => pon({ nota_pactado: x.target.value })} /></CampoControl>
          </>}
          <CampoControl etiqueta="Motivo *" ancho><input className="ck-input" maxLength={300} placeholder="Reducción de personal, mejor oferta, falta grave…" value={f.motivo}
            onChange={(x) => pon({ motivo: x.target.value })} /></CampoControl>
        </div>
        {preaviso && <Casilla checked={f.preaviso_dado} onCheckedChange={(v) => pon({ preaviso_dado: v === true })}
          etiqueta={f.causa === 'desahucio' ? 'Trabajó el preaviso' : 'Avisó con tiempo a la clínica'}
          ayuda={f.causa === 'desahucio' ? 'Si trabajó los días del preaviso, no se le pagan.' : 'Si no avisó, se anota en la liquidación y no se le descuenta (D3).'} />}
        <p className={APOYO}>Los préstamos pendientes se cobran solo de lo adquirido; el preaviso y la cesantía se pagan completos (D4).</p>
        {err && <p className="ck-tag ck-tag--danger m-0 self-start" role="alert">{err}</p>}
      </form>
    </Modal>
  );
}
