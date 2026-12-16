import { useEffect, useState } from 'react';
import {
  ALCANCES_HONORARIO, MODELOS_HONORARIO, NOMBRE_ALCANCE, NOMBRE_MODELO, NOMBRE_ROL, ROLES_HONORARIO, reglaHonorarioSchema,
  type AlcanceHonorario, type DatosHonorarios, type ModeloHonorario, type ReglaHonorarioFila, type RolHonorario,
} from '@ecovita/shared';
import { Boton, Modal, toast } from '@/kit';
import { Casilla } from '@/components/ecognia/Chips';
import { Campo } from '../ficha/FormDatos';
import { APOYO, CAMPOS } from '../clases';
import { guardarRegla } from './api';

/**
 * Una regla de honorarios (hon-1a, H2–H6): de la tabla de la clínica o una excepción de un médico. Cambiarla desde otra
 * fecha crea una versión nueva; la de antes queda en el historial.
 */
export type ReglaAbierta = { medico: { id: number; nombre: string } | null; regla: ReglaHonorarioFila | null };
const VACIO = { alcance: 'familia' as AlcanceHonorario, especialidad_id: '', categoria_id: '', item_id: '', rol: 'realiza' as RolHonorario,
  modelo: 'porcentaje' as ModeloHonorario, porcentaje: '', fijo: '', descontar_insumos: false, desde: '' };
const num = (v: string) => (v.trim() === '' ? null : Number(v));

export function ModalRegla({ abierta, d, onCerrar }: { abierta: ReglaAbierta | null; d: DatosHonorarios; onCerrar: () => void }) {
  const [f, setF] = useState(VACIO);
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => {
    const r = abierta?.regla;
    setF(r ? { alcance: r.alcance, especialidad_id: String(r.especialidad_id ?? ''), categoria_id: String(r.categoria_id ?? ''), item_id: String(r.item_id ?? ''),
      rol: r.rol, modelo: r.modelo, porcentaje: r.porcentaje == null ? '' : String(r.porcentaje), fijo: r.fijo == null ? '' : String(r.fijo),
      descontar_insumos: r.descontar_insumos, desde: d.hoy < r.desde ? r.desde : d.hoy } : { ...VACIO, desde: d.hoy });
  }, [abierta, d.hoy]);
  if (!abierta) return null;
  const { medico, regla } = abierta;
  const alcances = ALCANCES_HONORARIO.filter((a) => !(medico && a === 'especialidad'));
  const guardar = async () => {
    const x = reglaHonorarioSchema.safeParse({ ...f, id: regla?.id, medico_id: medico?.id ?? null, especialidad_id: num(f.especialidad_id), categoria_id: num(f.categoria_id),
      item_id: num(f.item_id), porcentaje: num(f.porcentaje), fijo: num(f.fijo) });
    if (!x.success) { toast('error', x.error.issues[0]!.message); return; }
    setOcupado(true);
    try { toast('ok', (await guardarRegla(x.data)).mensaje); onCerrar(); } catch (e) { toast('error', (e as Error).message); } finally { setOcupado(false); }
  };
  const t = (k: keyof typeof VACIO) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const de = medico ? `de ${medico.nombre}` : 'de la clínica';
  return (
    <Modal abierto onCerrar={onCerrar} icono="percent" tamano="lg" titulo={regla ? `Editar regla ${de}` : medico ? `Excepción para ${medico.nombre}` : 'Nueva regla de la clínica'}
      pie={<><Boton onClick={onCerrar}>Cancelar</Boton><Boton variante="primary" icono="save" ocupado={ocupado} onClick={() => void guardar()}>Guardar</Boton></>}>
      <form className="ck-apilado" noValidate onSubmit={(e) => { e.preventDefault(); void guardar(); }}>
        <p className={APOYO}>{medico ? 'Gana sobre la tabla de la clínica para este médico.' : 'Se aplica a todos los médicos que no tengan una excepción.'} La base
          es lo cobrado sin ITBIS, con el descuento repartido.</p>
        <div className={CAMPOS}>
          <Campo etiqueta="Se aplica a *"><select className="ck-select w-full" value={f.alcance} onChange={t('alcance')}>
            {alcances.map((a) => <option key={a} value={a}>{a === 'todo' ? 'Todos los servicios' : NOMBRE_ALCANCE[a]}</option>)}</select></Campo>
          {f.alcance === 'familia' && <Campo etiqueta="Familia *"><select className="ck-select w-full" value={f.categoria_id} onChange={t('categoria_id')}>
            <option value="">Elige la familia</option>{d.familias.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}</select></Campo>}
          {f.alcance === 'servicio' && <Campo etiqueta="Servicio *"><select className="ck-select w-full" value={f.item_id} onChange={t('item_id')}>
            <option value="">Elige el servicio</option>{d.servicios.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}</select></Campo>}
          {f.alcance === 'especialidad' && <Campo etiqueta="Especialidad *"><select className="ck-select w-full" value={f.especialidad_id} onChange={t('especialidad_id')}>
            <option value="">Elige la especialidad</option>{d.especialidades.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}</select></Campo>}
          <Campo etiqueta="Rol en el estudio" ayuda="Quien informa es quien firma el informe en PACS"><select className="ck-select w-full" value={f.rol} onChange={t('rol')}>
            {ROLES_HONORARIO.map((r) => <option key={r} value={r}>{NOMBRE_ROL[r]}</option>)}</select></Campo>
          <Campo etiqueta="Cómo se calcula"><select className="ck-select w-full" value={f.modelo} onChange={t('modelo')}>
            {MODELOS_HONORARIO.map((m) => <option key={m} value={m}>{NOMBRE_MODELO[m]}</option>)}</select></Campo>
          {f.modelo !== 'fijo' && <Campo etiqueta="Porcentaje *"><input className="ck-input tabular-nums" inputMode="decimal" value={f.porcentaje} onChange={t('porcentaje')} placeholder="40" /></Campo>}
          {f.modelo !== 'porcentaje' && <Campo etiqueta="Monto fijo por estudio (RD$) *"><input className="ck-input tabular-nums" inputMode="decimal" value={f.fijo} onChange={t('fijo')} placeholder="300" /></Campo>}
          <Campo etiqueta="Vigente desde *" ayuda={regla ? 'Otra fecha crea una versión nueva; la de antes queda en el historial' : undefined}>
            <input type="date" className="ck-input" value={f.desde} onChange={t('desde')} /></Campo>
        </div>
        <Casilla etiqueta="Descontar insumos" checked={f.descontar_insumos} onCheckedChange={(v) => setF({ ...f, descontar_insumos: v === true })}
          ayuda="Solo en los estudios que lo pidan: a la base se le resta el costo de los insumos usados." />
      </form>
    </Modal>
  );
}
