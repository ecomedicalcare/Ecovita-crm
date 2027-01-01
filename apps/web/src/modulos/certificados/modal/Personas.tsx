import { useState } from 'react';
import type { MedicoCert, PacienteCert } from '@ecovita/shared';
import { CampoBuscar, Rotulo } from '@/kit';
import { buscarMedicos, buscarPacientes, paciente as traerPaciente } from '../api';
import { cedulaRD, dr } from '../util';
import { ELEGIDO } from './piezas';

/** Médico emisor y paciente. En edición el paciente no cambia; desde una consulta, ninguno de los dos. */
const SIN = () => 'Sin resultados';
const SIN_MEDICO = () => 'Sin resultados. Si falta un médico, pídele que te autorice en su ficha.';
const sexo = (s?: string | null) => ((s || 'M') === 'M' ? 'Masculino' : 'Femenino');
const APOYO = 'text-xs text-muted-foreground';
const datos = (...x: (string | false | null | undefined)[]) => x.filter(Boolean).join(' · ');

export function Medico({ med, fijo, error, poner }: { med: MedicoCert | null; fijo?: boolean; error?: string; poner: (m: MedicoCert) => void }) {
  const [t, setT] = useState(med ? `${med.nombre} ${med.apellido}` : '');
  return (
    <div className="grid min-w-0 gap-2">
      {fijo ? <Rotulo>Médico emisor</Rotulo> : (
        <CampoBuscar<MedicoCert> etiqueta="Médico emisor" obligatorio error={error} texto={t} onTexto={setT} buscar={buscarMedicos} placeholder="Nombre o exequátur…" vacio={SIN_MEDICO}
          pintar={(m) => <span className="grid min-w-0"><b className="break-words">{`${dr(m.sexo)} ${m.nombre} ${m.apellido}`}</b>
            <small>{datos(m.especialidad, m.exequatur && `Exq: ${m.exequatur}`, m.cmd && `CMD: ${m.cmd}`)}</small></span>}
          elegir={(m) => { setT(`${m.nombre} ${m.apellido}`); poner(m); }} />
      )}
      {med && <div className={ELEGIDO}><b className="font-semibold break-words">{`${dr(med.sexo)} ${med.nombre} ${med.apellido}`}</b>{med.especialidad && <span className={APOYO}>{med.especialidad}</span>}</div>}
    </div>
  );
}

export function Paciente({ pac, editable, error, poner }: { pac: PacienteCert | null; editable: boolean; error?: string; poner: (p: PacienteCert) => void }) {
  const [t, setT] = useState('');
  const elegir = async (id: number) => { const p = await traerPaciente(id).catch(() => null); if (p) { poner(p); setT(`${p.nombre}${p.apellido ? ` ${p.apellido}` : ''}`); } };
  const doc = pac?.cedula ? `Cédula: ${cedulaRD(pac.cedula)}` : pac?.pasaporte ? `Pasaporte: ${pac.pasaporte}` : 'Sin documento';
  return (
    <div className="grid min-w-0 gap-2">
      {!editable ? <Rotulo>Paciente</Rotulo> : (
        <CampoBuscar<PacienteCert> etiqueta="Paciente" obligatorio error={error} texto={t} onTexto={setT} buscar={buscarPacientes} espera={300} placeholder="Nombre o cédula…" vacio={SIN}
          pintar={(p) => <span className="grid min-w-0"><b className="break-words">{`${p.nombre} ${p.apellido}`}</b>
            <small>{datos(p.cedula || p.pasaporte || 'Sin documento', p.edad != null && `${p.edad} años`, sexo(p.sexo))}</small></span>}
          elegir={(p) => void elegir(p.id)} />
      )}
      {pac && <div className={ELEGIDO}><b className="font-semibold break-words">{`${pac.nombre}${pac.apellido ? ` ${pac.apellido}` : ''}`}</b>
        <span className={APOYO}>{datos(doc, pac.edad != null && `${pac.edad} años`, sexo(pac.sexo))}</span></div>}
    </div>
  );
}
export const cargarPaciente = traerPaciente;
