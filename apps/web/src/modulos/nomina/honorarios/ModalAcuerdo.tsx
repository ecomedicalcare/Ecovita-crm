import { useEffect, useState } from 'react';
import { acuerdoHonorarioSchema, type DatosHonorarios, type MedicoHonorarios } from '@ecovita/shared';
import { Boton, BotonIcono, Modal, toast } from '@/kit';
import { Casilla } from '@/components/ecognia/Chips';
import { Campo } from '../ficha/FormDatos';
import { APOYO, CAMPOS, TITULO } from '../clases';
import { guardarAcuerdo } from './api';

/**
 * El acuerdo de un médico (hon-1a): si cobra honorarios (H7), cómo cobra (H8), el escalonado y el mínimo (H3) y las ARS a
 * las que les factura él mismo (H9). Sus excepciones se manejan en la lista de excepciones. Otra fecha = versión nueva (H6).
 */
type Tramo = { desde: string; puntos: string };
const vacio = (hoy: string) => ({ cobra: true, persona: 'fisica' as 'fisica' | 'sociedad', rnc: '', emite_comprobante: false, minimo_mes: '',
  tramos: [] as Tramo[], ars: [] as number[], notas: '', desde: hoy });

export function ModalAcuerdo({ m, d, onCerrar }: { m: MedicoHonorarios | null; d: DatosHonorarios; onCerrar: () => void }) {
  const [f, setF] = useState(vacio(d.hoy));
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => {
    const a = m?.acuerdo;
    setF(a ? { cobra: a.cobra, persona: a.persona, rnc: a.rnc ?? '', emite_comprobante: a.emite_comprobante, minimo_mes: a.minimo_mes == null ? '' : String(a.minimo_mes),
      tramos: a.tramos.map((t) => ({ desde: String(t.desde), puntos: String(t.puntos) })), ars: a.ars_directas, notas: a.notas ?? '',
      desde: a.desde > d.hoy ? a.desde : d.hoy } : vacio(d.hoy));
  }, [m, d.hoy]);
  if (!m) return null;
  const guardar = async () => {
    const x = acuerdoHonorarioSchema.safeParse({ medico_id: m.medico_id, cobra: f.cobra, persona: f.persona, rnc: f.rnc, emite_comprobante: f.emite_comprobante,
      minimo_mes: f.minimo_mes.trim() ? Number(f.minimo_mes) : null, tramos: f.tramos.map((t) => ({ desde: Number(t.desde), puntos: Number(t.puntos) })),
      ars_directas: f.ars, notas: f.notas, desde: f.desde });
    if (!x.success) { toast('error', x.error.issues[0]!.message); return; }
    setOcupado(true);
    try { toast('ok', (await guardarAcuerdo(x.data)).mensaje); onCerrar(); } catch (e) { toast('error', (e as Error).message); } finally { setOcupado(false); }
  };
  const tramo = (i: number, k: keyof Tramo, v: string) => setF({ ...f, tramos: f.tramos.map((t, j) => (j === i ? { ...t, [k]: v } : t)) });
  const ars = (id: number, si: boolean) => setF({ ...f, ars: si ? [...f.ars, id] : f.ars.filter((x) => x !== id) });
  return (
    <Modal abierto onCerrar={onCerrar} icono="stethoscope" tamano="lg" titulo={`Acuerdo de ${m.nombre}`}
      pie={<><Boton onClick={onCerrar}>Cancelar</Boton><Boton variante="primary" icono="save" ocupado={ocupado} onClick={() => void guardar()}>Guardar</Boton></>}>
      <form className="ck-apilado" noValidate onSubmit={(e) => { e.preventDefault(); void guardar(); }}>
        <Casilla etiqueta="Cobra honorarios" checked={f.cobra} onCheckedChange={(v) => setF({ ...f, cobra: v === true })}
          ayuda="Apagado, no se le liquida nada (por ejemplo, un médico empleado con salario)." />
        {f.cobra && <>
          <div className={CAMPOS}>
            <Campo etiqueta="Cobra como"><select className="ck-select w-full" value={f.persona} onChange={(e) => setF({ ...f, persona: e.target.value as 'fisica' | 'sociedad' })}>
              <option value="fisica">Persona física</option><option value="sociedad">Sociedad (con RNC)</option></select></Campo>
            {f.persona === 'sociedad' && <Campo etiqueta="RNC de la sociedad *"><input className="ck-input tabular-nums" inputMode="numeric" value={f.rnc} onChange={(e) => setF({ ...f, rnc: e.target.value })} /></Campo>}
            <Campo etiqueta="Mínimo garantizado al mes (RD$)" ayuda="Opcional: si su parte del mes no llega, se completa">
              <input className="ck-input tabular-nums" inputMode="decimal" value={f.minimo_mes} onChange={(e) => setF({ ...f, minimo_mes: e.target.value })} /></Campo>
            <Campo etiqueta="Vigente desde *" ayuda="Otra fecha crea una versión nueva; la de antes queda en el historial">
              <input type="date" className="ck-input" value={f.desde} onChange={(e) => setF({ ...f, desde: e.target.value })} /></Campo>
          </div>
          <Casilla etiqueta="Emite su propio comprobante fiscal" checked={f.emite_comprobante} onCheckedChange={(v) => setF({ ...f, emite_comprobante: v === true })}
            ayuda="Si no, la clínica emite el comprobante al liquidarle (hon-3)." />
          <section className="flex min-w-0 flex-col gap-2" aria-label="Escalonado por volumen">
            <h3 className={TITULO}>Escalonado por volumen</h3>
            <p className={APOYO}>Desde cierto número de estudios en el período, sus porcentajes suben unos puntos. Ejemplo: desde el estudio 101, 5 puntos más.</p>
            {f.tramos.map((t, i) => <div key={i} className="flex min-w-0 flex-wrap items-end gap-2">
              <Campo etiqueta="Desde el estudio"><input className="ck-input tabular-nums" inputMode="numeric" value={t.desde} onChange={(e) => tramo(i, 'desde', e.target.value)} /></Campo>
              <Campo etiqueta="Puntos más"><input className="ck-input tabular-nums" inputMode="decimal" value={t.puntos} onChange={(e) => tramo(i, 'puntos', e.target.value)} /></Campo>
              <BotonIcono icono="x" etiqueta={`Quitar el tramo ${i + 1}`} onClick={() => setF({ ...f, tramos: f.tramos.filter((_, j) => j !== i) })} />
            </div>)}
            {f.tramos.length < 5 && <Boton tamano="sm" icono="plus" className="self-start" onClick={() => setF({ ...f, tramos: [...f.tramos, { desde: '', puntos: '' }] })}>Agregar tramo</Boton>}
          </section>
          <section className="flex min-w-0 flex-col gap-2" aria-label="ARS a las que factura directo">
            <h3 className={TITULO}>ARS a las que les factura él mismo</h3>
            <p className={APOYO}>Esas partes no se le liquidan: la ARS se las paga a él. Salen en un reporte para que nadie las cobre dos veces.</p>
            <div className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-2">
              {d.ars.map((a) => <Casilla key={a.id} etiqueta={a.nombre} checked={f.ars.includes(a.id)} onCheckedChange={(v) => ars(a.id, v === true)} />)}
            </div>
          </section>
        </>}
        {!f.cobra && <Campo etiqueta="Vigente desde *"><input type="date" className="ck-input" value={f.desde} onChange={(e) => setF({ ...f, desde: e.target.value })} /></Campo>}
        <Campo etiqueta="Notas"><textarea className="ck-input" rows={2} maxLength={500} value={f.notas} onChange={(e) => setF({ ...f, notas: e.target.value })} /></Campo>
      </form>
    </Modal>
  );
}
