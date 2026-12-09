import { useEffect, useState } from 'react';
import type { EmpleadoFila } from '@ecovita/shared';
import { Boton, Modal, toast } from '@/kit';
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
      <form className="ck-apilado" noValidate onSubmit={(x) => { x.preventDefault(); void guardar(); }}>
        <div className={CAMPOS}>
          <label className="ck-field"><span className="ck-label">Cargo</span><input className="ck-input" maxLength={100} value={f.cargo} onChange={(x) => setF({ ...f, cargo: x.target.value })} /></label>
          <label className="ck-field"><span className="ck-label">Área</span><input className="ck-input" maxLength={100} value={f.area} onChange={(x) => setF({ ...f, area: x.target.value })} /></label>
          <label className="ck-field"><span className="ck-label">Fecha de ingreso</span><input type="date" className="ck-input" value={f.fecha_ingreso} onChange={(x) => setF({ ...f, fecha_ingreso: x.target.value })} /></label>
          <label className="ck-field"><span className="ck-label">Tipo de examen</span>
            <select className="ck-select w-full" value={f.tipo_examen} onChange={(x) => setF({ ...f, tipo_examen: x.target.value })}>
              <option value="">Sin indicar</option>{tipos.map((t) => <option key={t.clave} value={t.clave}>{t.nombre}</option>)}</select></label>
        </div>
        <Casilla checked={f.puesto_riesgo} onCheckedChange={(v) => setF({ ...f, puesto_riesgo: v === true })} etiqueta="Puesto de riesgo"
          ayuda="Alturas, espacios confinados, químicos, maquinaria… Pide exámenes más seguidos." />
      </form>
    </Modal>
  );
}
