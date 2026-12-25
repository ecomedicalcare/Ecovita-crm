import { useEffect, useState } from 'react';
import {
  ALCANCES_HONORARIO, MODELOS_HONORARIO, NOMBRE_ALCANCE, NOMBRE_MODELO, NOMBRE_ROL, ROLES_HONORARIO, reglaHonorarioSchema,
  type AlcanceHonorario, type DatosHonorarios, type ModeloHonorario, type ReglaHonorarioFila, type RolHonorario,
} from '@ecovita/shared';
import { Boton, Campo, CampoControl, Modal, toast, Seleccion, Apilado, useErrores, useCambios } from '@/kit';
import { Casilla } from '@/components/ecognia/Chips';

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
  const cambios = useCambios(f, !!abierta, abierta);
  const e = useErrores();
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
    if (ocupado) return;
    const d = e.validar(reglaHonorarioSchema.safeParse({ ...f, id: regla?.id, medico_id: medico?.id ?? null, especialidad_id: num(f.especialidad_id), categoria_id: num(f.categoria_id),
      item_id: num(f.item_id), porcentaje: num(f.porcentaje), fijo: num(f.fijo) }));
    if (!d) return;
    setOcupado(true);
    try { toast('ok', (await guardarRegla(d)).mensaje); onCerrar(); } catch (e) { toast('error', (e as Error).message); } finally { setOcupado(false); }
  };
  const t = (k: keyof typeof VACIO) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const de = medico ? `de ${medico.nombre}` : 'de la clínica';
  return (
    <Modal abierto onCerrar={onCerrar} antesDeCerrar={cambios.preguntar} icono="percent" tamano="lg" titulo={regla ? `Editar regla ${de}` : medico ? `Excepción para ${medico.nombre}` : 'Nueva regla de la clínica'}
      pie={<><Boton onClick={cambios.cerrarCon(onCerrar)}>Cancelar</Boton><Boton variante="primary" icono="save" ocupado={ocupado} onClick={() => void guardar()}>Guardar regla</Boton></>}>
      <Apilado como="form" noValidate onSubmit={(e) => { e.preventDefault(); void guardar(); }}>
        <p className={APOYO}>{medico ? 'Gana sobre la tabla de la clínica para este médico.' : 'Se aplica a todos los médicos que no tengan una excepción.'} La base
          es lo cobrado sin ITBIS, con el descuento repartido.</p>
        <div className={CAMPOS}>
          <CampoControl etiqueta="Se aplica a *" {...e.para('alcance')}><Seleccion valor={f.alcance} onCambiar={(v) => t('alcance')({ target: { value: v } })} opciones={[...alcances.map((a) => ({ valor: String(a), etiqueta: a === 'todo' ? 'Todos los servicios' : NOMBRE_ALCANCE[a] }))]} /></CampoControl>
          {f.alcance === 'familia' && <CampoControl etiqueta="Familia *" {...e.para('categoria_id')}><Seleccion valor={f.categoria_id} onCambiar={(v) => t('categoria_id')({ target: { value: v } })} opciones={[{ valor: "", etiqueta: "Elige la familia" }, ...d.familias.map((x) => ({ valor: String(x.id), etiqueta: x.nombre }))]} /></CampoControl>}
          {f.alcance === 'servicio' && <CampoControl etiqueta="Servicio *" {...e.para('item_id')}><Seleccion valor={f.item_id} onCambiar={(v) => t('item_id')({ target: { value: v } })} opciones={[{ valor: "", etiqueta: "Elige el servicio" }, ...d.servicios.map((x) => ({ valor: String(x.id), etiqueta: x.nombre }))]} /></CampoControl>}
          {f.alcance === 'especialidad' && <CampoControl etiqueta="Especialidad *" {...e.para('especialidad_id')}><Seleccion valor={f.especialidad_id} onCambiar={(v) => t('especialidad_id')({ target: { value: v } })} opciones={[{ valor: "", etiqueta: "Elige la especialidad" }, ...d.especialidades.map((x) => ({ valor: String(x.id), etiqueta: x.nombre }))]} /></CampoControl>}
          <CampoControl etiqueta="Rol en el estudio" ayuda="Quien informa es quien firma el informe en PACS" {...e.para('rol')}><Seleccion valor={f.rol} onCambiar={(v) => t('rol')({ target: { value: v } })} opciones={[...ROLES_HONORARIO.map((r) => ({ valor: String(r), etiqueta: NOMBRE_ROL[r] }))]} /></CampoControl>
          <CampoControl etiqueta="Cómo se calcula" {...e.para('modelo')}><Seleccion valor={f.modelo} onCambiar={(v) => t('modelo')({ target: { value: v } })} opciones={[...MODELOS_HONORARIO.map((m) => ({ valor: String(m), etiqueta: NOMBRE_MODELO[m] }))]} /></CampoControl>
          {f.modelo !== 'fijo' && <CampoControl etiqueta="Porcentaje *" {...e.para('porcentaje')}><Campo claseEntrada="tabular-nums" inputMode="decimal" value={f.porcentaje} onChange={t('porcentaje')} placeholder="40" /></CampoControl>}
          {f.modelo !== 'porcentaje' && <CampoControl etiqueta="Monto fijo por estudio (RD$) *" {...e.para('fijo')}><Campo claseEntrada="tabular-nums" inputMode="decimal" value={f.fijo} onChange={t('fijo')} placeholder="300" /></CampoControl>}
          <CampoControl etiqueta="Vigente desde *" ayuda={regla ? 'Otra fecha crea una versión nueva; la de antes queda en el historial' : undefined} {...e.para('desde')}>
            <Campo type="date"  value={f.desde} onChange={t('desde')} /></CampoControl>
        </div>
        <Casilla etiqueta="Descontar insumos" checked={f.descontar_insumos} onCheckedChange={(v) => setF({ ...f, descontar_insumos: v === true })}
          ayuda="Solo en los estudios que lo pidan: a la base se le resta el costo de los insumos usados." />
      </Apilado>
    </Modal>
  );
}
