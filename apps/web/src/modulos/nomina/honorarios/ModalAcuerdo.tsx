import { useEffect, useState } from 'react';
import { acuerdoHonorarioSchema, type DatosHonorarios, type MedicoHonorarios } from '@ecovita/shared';
import { Boton, BotonIcono, Campo, CampoControl, Modal, toast, Seleccion, Apilado, CampoArea, useErrores, useCambios } from '@/kit';
import { Casilla } from '@/components/ecognia/Chips';

import { APOYO, CAMPOS, TITULO } from '../clases';
import { guardarAcuerdo } from './api';

/**
 * El acuerdo de un médico (hon-1a): si cobra honorarios (H7), cómo cobra (H8), el escalonado y el mínimo (H3). Las ARS que
 * factura él mismo (H9) pasaron a «ARS y códigos» en hon-2a (A1). Sus excepciones se manejan en la lista de excepciones. Otra fecha = versión nueva (H6).
 */
type Tramo = { desde: string; puntos: string };
const vacio = (hoy: string) => ({ cobra: true, persona: 'fisica' as 'fisica' | 'sociedad', rnc: '', emite_comprobante: false, minimo_mes: '',
  tramos: [] as Tramo[], notas: '', desde: hoy });

export function ModalAcuerdo({ m, d, onCerrar }: { m: MedicoHonorarios | null; d: DatosHonorarios; onCerrar: () => void }) {
  const [f, setF] = useState(vacio(d.hoy));
  const [ocupado, setOcupado] = useState(false);
  const cambios = useCambios(f, !!m, m);
  const e = useErrores();
  useEffect(() => {
    const a = m?.acuerdo;
    setF(a ? { cobra: a.cobra, persona: a.persona, rnc: a.rnc ?? '', emite_comprobante: a.emite_comprobante, minimo_mes: a.minimo_mes == null ? '' : String(a.minimo_mes),
      tramos: a.tramos.map((t) => ({ desde: String(t.desde), puntos: String(t.puntos) })), notas: a.notas ?? '',
      desde: a.desde > d.hoy ? a.desde : d.hoy } : vacio(d.hoy));
  }, [m, d.hoy]);
  if (!m) return null;
  const guardar = async () => {
    if (ocupado) return;
    // Sin cambios no se manda nada: guardar crearía otra versión vigente desde hoy (BTN-004)
    if (m.acuerdo && !cambios.sucio) { toast('info', 'No cambiaste nada del acuerdo.'); onCerrar(); return; }
    const d = e.validar(acuerdoHonorarioSchema.safeParse({ medico_id: m.medico_id, cobra: f.cobra, persona: f.persona, rnc: f.rnc, emite_comprobante: f.emite_comprobante,
      minimo_mes: f.minimo_mes.trim() ? Number(f.minimo_mes) : null, tramos: f.tramos.map((t) => ({ desde: Number(t.desde), puntos: Number(t.puntos) })), notas: f.notas,
      desde: f.desde }));
    if (!d) return;
    setOcupado(true);
    try { toast('ok', (await guardarAcuerdo(d)).mensaje); onCerrar(); } catch (e) { toast('error', (e as Error).message); } finally { setOcupado(false); }
  };
  const tramo = (i: number, k: keyof Tramo, v: string) => setF({ ...f, tramos: f.tramos.map((t, j) => (j === i ? { ...t, [k]: v } : t)) });
  return (
    <Modal abierto onCerrar={onCerrar} antesDeCerrar={cambios.preguntar} icono="stethoscope" tamano="lg" titulo={`Acuerdo de ${m.nombre}`}
      pie={<><Boton onClick={cambios.cerrarCon(onCerrar)}>Cancelar</Boton><Boton variante="primary" icono="save" ocupado={ocupado} onClick={() => void guardar()}>Guardar acuerdo</Boton></>}>
      <Apilado como="form" noValidate onSubmit={(e) => { e.preventDefault(); void guardar(); }}>
        <Casilla etiqueta="Cobra honorarios" checked={f.cobra} onCheckedChange={(v) => setF({ ...f, cobra: v === true })}
          ayuda="Apagado, no se le liquida nada (por ejemplo, un médico empleado con salario)." />
        {f.cobra && <>
          <div className={CAMPOS}>
            <CampoControl etiqueta="Cobra como" {...e.para('persona')}><Seleccion valor={f.persona} onCambiar={(v) => setF({ ...f, persona: v as 'fisica' | 'sociedad' })} opciones={[{ valor: "fisica", etiqueta: "Persona física" }, { valor: "sociedad", etiqueta: "Sociedad (con RNC)" }]} /></CampoControl>
            {f.persona === 'sociedad' && <CampoControl etiqueta="RNC de la sociedad *" {...e.para('rnc')}><Campo claseEntrada="tabular-nums" inputMode="numeric" value={f.rnc} onChange={(e) => setF({ ...f, rnc: e.target.value })} /></CampoControl>}
            <CampoControl etiqueta="Mínimo garantizado al mes (RD$)" ayuda="Opcional: si su parte del mes no llega, se completa" {...e.para('minimo_mes')}>
              <Campo claseEntrada="tabular-nums" inputMode="decimal" value={f.minimo_mes} onChange={(e) => setF({ ...f, minimo_mes: e.target.value })} /></CampoControl>
            <CampoControl etiqueta="Vigente desde *" ayuda="Otra fecha crea una versión nueva; la de antes queda en el historial" {...e.para('desde')}>
              <Campo type="date"  value={f.desde} onChange={(e) => setF({ ...f, desde: e.target.value })} /></CampoControl>
          </div>
          <Casilla etiqueta="Emite su propio comprobante fiscal" checked={f.emite_comprobante} onCheckedChange={(v) => setF({ ...f, emite_comprobante: v === true })}
            ayuda="Si no, la clínica emite el comprobante al liquidarle (hon-3)." />
          <section className="flex min-w-0 flex-col gap-2" aria-label="Escalonado por volumen">
            <h3 className={TITULO}>Escalonado por volumen</h3>
            <p className={APOYO}>Desde cierto número de estudios en el período, sus porcentajes suben unos puntos. Ejemplo: desde el estudio 101, 5 puntos más.</p>
            {f.tramos.map((t, i) => <div key={i} className="flex min-w-0 flex-wrap items-end gap-2">
              <CampoControl etiqueta="Desde el estudio"><Campo claseEntrada="tabular-nums" inputMode="numeric" value={t.desde} onChange={(e) => tramo(i, 'desde', e.target.value)} /></CampoControl>
              <CampoControl etiqueta="Puntos más"><Campo claseEntrada="tabular-nums" inputMode="decimal" value={t.puntos} onChange={(e) => tramo(i, 'puntos', e.target.value)} /></CampoControl>
              <BotonIcono icono="x" etiqueta={`Quitar el tramo ${i + 1}`} onClick={() => setF({ ...f, tramos: f.tramos.filter((_, j) => j !== i) })} />
            </div>)}
            {f.tramos.length < 5 && <Boton tamano="sm" icono="plus" className="self-start" onClick={() => setF({ ...f, tramos: [...f.tramos, { desde: '', puntos: '' }] })}>Agregar tramo</Boton>}
          </section>
          <p className={APOYO}>Las ARS a las que les factura él mismo, con su código de prestador, se anotan en Honorarios › Quién factura o en su ficha.</p>
        </>}
        {!f.cobra && <CampoControl etiqueta="Vigente desde *" {...e.para('desde')}><Campo type="date"  value={f.desde} onChange={(e) => setF({ ...f, desde: e.target.value })} /></CampoControl>}
        <CampoControl etiqueta="Notas" {...e.para('notas')}><CampoArea rows={2} maxLength={500} value={f.notas} onChange={(e) => setF({ ...f, notas: e.target.value })} /></CampoControl>
      </Apilado>
    </Modal>
  );
}
