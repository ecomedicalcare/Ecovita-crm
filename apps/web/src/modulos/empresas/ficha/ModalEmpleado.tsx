import { useEffect, useState } from 'react';
import type { EmpleadoFila } from '@ecovita/shared';
import { Apilado, Boton, Campo, Fecha, Modal, Seleccion, toast } from '@/kit';
import { Casilla } from '@/components/ecognia/Chips';
import { editarEmpleado } from './api-empleados';
import { CAMPOS } from '../clases';

/** Datos laborales de un empleado (empresas-3): cargo, área, puesto de riesgo, fecha de ingreso y tipo de examen. */
export function ModalEmpleado({ empresa, e, tipos, onCerrar }: { empresa: number; e: EmpleadoFila | null; tipos: { clave: string; nombre: string }[]; onCerrar: () => void }) {
  const [f, setF] = useState({ cargo: '', area: '', puesto_riesgo: false, fecha_ingreso: '', tipo_examen: '' });
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => { if (e) setF({ cargo: e.cargo, area: e.area, puesto_riesgo: e.puesto_riesgo, fecha_ingreso: e.fecha_ingreso, tipo_examen: e.tipo_examen }); }, [e]);
  const guardar = async () => {
    if (!e) return;
    setOcupado(true);
    try { toast('ok', (await editarEmpleado(empresa, e.id, f)).mensaje); onCerrar(); } catch (x) { toast('error', (x as Error).message); } finally { setOcupado(false); }
  };
  return (
    <Modal abierto={!!e} onCerrar={onCerrar} icono="hard-hat" titulo={e ? e.nombre : 'Empleado'} subtitulo="Datos del empleado en esta empresa."
      pie={<><Boton onClick={onCerrar}>Cancelar</Boton><Boton variante="primary" icono="save" ocupado={ocupado} onClick={() => void guardar()}>Guardar</Boton></>}>
      <Apilado como="form" noValidate onSubmit={(x) => { x.preventDefault(); void guardar(); }}>
        <div className={CAMPOS}>
          <Campo etiqueta="Cargo" maxLength={100} autoComplete="organization-title" value={f.cargo} onChange={(x) => setF({ ...f, cargo: x.target.value })} />
          <Campo etiqueta="Área" maxLength={100} value={f.area} onChange={(x) => setF({ ...f, area: x.target.value })} />
          <Fecha etiqueta="Fecha de ingreso" valor={f.fecha_ingreso} onCambiar={(v) => setF({ ...f, fecha_ingreso: v })} />
          <Seleccion etiqueta="Tipo de examen" valor={f.tipo_examen} onCambiar={(v) => setF({ ...f, tipo_examen: v })}
            opciones={[{ valor: '', etiqueta: 'Sin indicar' }, ...tipos.map((t) => ({ valor: t.clave, etiqueta: t.nombre }))]} />
        </div>
        <Casilla checked={f.puesto_riesgo} onCheckedChange={(v) => setF({ ...f, puesto_riesgo: v === true })} etiqueta="Puesto de riesgo"
          ayuda="Alturas, espacios confinados, químicos, maquinaria… Pide exámenes más seguidos." />
      </Apilado>
    </Modal>
  );
}
