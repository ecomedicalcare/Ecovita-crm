import { useEffect, useMemo, useState } from 'react';
import { cuotasNecesarias, nombreQuincena, prestamoSchema, sumarQuincenas, tablaCuotas } from '@ecovita/shared';
import { Alternar, Boton, Campo, CampoControl, Modal, money, nf, Seleccion, Apilado, useCambios, useErrores } from '@/kit';
import { Aviso } from '@/components/ecognia/Bloques';
import { useConsulta } from '@/lib/consulta';
import { claveTope, crearPrestamo, tope } from '../api';
import { APOYO, CAMPOS } from '../clases';
import { ElegirEmpleado } from '../novedades/ElegirEmpleado';
import { hacer, opcionesQuincena, quincenaActual } from '../novedades/comun';

/**
 * Registrar un préstamo o avance (nom-2, §3.3). Muestra el salario, el neto estimado de la quincena y la cuota máxima
 * (30 % del neto, menos lo que ya se le descuenta); si la cuota no cabe, propone cuántas cuotas hacen falta. Sin intereses.
 */
type Form = { empleado: { id: number; nombre: string } | null; tipo: 'prestamo' | 'avance'; monto: string; cuotas: string; primera: string; motivo: string };
const VACIO = (): Form => ({ empleado: null, tipo: 'prestamo', monto: '', cuotas: '4', primera: sumarQuincenas(quincenaActual(), 1), motivo: '' });

export function ModalPrestamo({ abierto, onCerrar }: { abierto: boolean; onCerrar: () => void }) {
  const [f, setF] = useState<Form>(VACIO);
  const [ocupado, setOcupado] = useState(false);
  const eid = f.empleado?.id ?? 0;
  const { datos: t } = useConsulta(claveTope(eid), () => tope(eid), { activa: eid > 0 });
  const monto = Number(f.monto) || 0, cuotas = f.tipo === 'avance' ? 1 : Math.max(1, Math.floor(Number(f.cuotas) || 1));
  const tabla = useMemo(() => (monto > 0 ? tablaCuotas(monto, cuotas, f.primera) : []), [monto, cuotas, f.primera]);
  const cuota = tabla[0]?.monto ?? 0;
  const pasa = !!t?.salario && cuota > t.cuota_max + 0.004;
  const sugeridas = pasa && t ? cuotasNecesarias(monto, t.cuota_max) : null;
  const e = useErrores(() => prestamoSchema.safeParse({ empleado_id: eid, tipo: f.tipo, monto, cuotas, primera: f.primera, motivo: f.motivo }));
  const cambios = useCambios(f, abierto);
  useEffect(() => { if (abierto) { setF(VACIO()); e.limpiar(); } }, [abierto]); // eslint-disable-line react-hooks/exhaustive-deps
  const pon = (x: Partial<Form>) => setF((a) => ({ ...a, ...x }));
  const guardar = async () => {
    if (ocupado) return;
    const d = e.validar();
    if (!d) return;
    setOcupado(true);
    if (await hacer(() => crearPrestamo(d))) onCerrar();
    setOcupado(false);
  };
  return (
    <Modal abierto={abierto} onCerrar={onCerrar} antesDeCerrar={cambios.preguntar} tamano="lg" icono="hand-coins" titulo="Nuevo préstamo o avance" subtitulo="Sin intereses. Queda por aprobar: lo aprueba otra persona."
      pie={<><Boton onClick={cambios.cerrarCon(onCerrar)}>Cancelar</Boton><Boton variante="primary" icono="save" ocupado={ocupado} onClick={() => void guardar()}>Registrar préstamo</Boton></>}>
      <Apilado como="form" noValidate onSubmit={(x) => { x.preventDefault(); void guardar(); }}>
        <div className={CAMPOS}>
          <CampoControl etiqueta="Empleado *" ancho {...e.para('empleado_id')}><ElegirEmpleado nombre={f.empleado?.nombre ?? ''} elegir={(e) => pon({ empleado: e })} /></CampoControl>
          <CampoControl etiqueta="Tipo"><Alternar etiqueta="Tipo" valor={f.tipo} onCambiar={(v) => pon({ tipo: v as Form['tipo'] })}
            opciones={[{ valor: 'prestamo', etiqueta: 'Préstamo' }, { valor: 'avance', etiqueta: 'Avance' }]} /></CampoControl>
          <CampoControl etiqueta="Monto *" {...e.para('monto')}><Campo claseEntrada="tabular-nums" type="number" inputMode="decimal" min={0} step="0.01" value={f.monto} onChange={(x) => pon({ monto: x.target.value })} /></CampoControl>
          {f.tipo === 'prestamo' && <CampoControl etiqueta="Cuotas quincenales *" {...e.para('cuotas')}><Campo claseEntrada="tabular-nums" type="number" inputMode="numeric" min={1} max={120} value={f.cuotas} onChange={(x) => pon({ cuotas: x.target.value })} /></CampoControl>}
          <CampoControl etiqueta={f.tipo === 'avance' ? 'Se descuenta en *' : 'Primera cuota *'} {...e.para('primera')}><Seleccion valor={f.primera} onCambiar={(v) => pon({ primera: v })} opciones={[...opcionesQuincena(0, 12).map((q) => ({ valor: String(q.valor), etiqueta: q.etiqueta }))]} /></CampoControl>
          <CampoControl etiqueta="Motivo" ancho {...e.para('motivo')}><Campo maxLength={300} placeholder="Emergencia médica, estudios…" value={f.motivo} onChange={(x) => pon({ motivo: x.target.value })} /></CampoControl>
        </div>
        {t && (t.salario ? (
          <p className={APOYO}>Salario {money(t.salario)} · neto estimado de la quincena {money(t.neto)} · cuota máxima (30 %) {money(t.cuota_max)}
            {t.saldo_activo > 0 && ` · ya debe ${money(t.saldo_activo)}`}.</p>
        ) : <Aviso tono="aviso">No tiene salario registrado: agrégalo en su ficha antes de prestarle.</Aviso>)}
        {monto > 0 && <p className={APOYO}>{f.tipo === 'avance' ? `Se descuenta entero en la ${nombreQuincena(f.primera)}.`
          : `${nf(cuotas)} cuotas de ${money(cuota)}, de la ${nombreQuincena(f.primera)} a la ${nombreQuincena(tabla[tabla.length - 1]!.quincena)}.`}</p>}
        {pasa && <Aviso tono="aviso">La cuota pasa del 30 % del neto.{sugeridas && sugeridas <= 120 ? ` Con ${nf(sugeridas)} cuotas sí cabe${f.tipo === 'avance' ? ' (regístralo como préstamo)' : ''}.` : ''}</Aviso>}
        {sugeridas && f.tipo === 'prestamo' && sugeridas <= 120 && <Boton tamano="sm" icono="wand-sparkles" className="self-start" onClick={() => pon({ cuotas: String(sugeridas) })}>Usar {nf(sugeridas)} cuotas</Boton>}
        {e.general(['empleado_id', 'monto', 'cuotas', 'primera', 'motivo']) && <Aviso tono="peligro">{e.general(['empleado_id', 'monto', 'cuotas', 'primera', 'motivo'])}</Aviso>}
      </Apilado>
    </Modal>
  );
}
