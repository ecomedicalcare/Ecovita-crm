import { useState } from 'react';
import type { MedicoCert, PacienteCert } from '@ecovita/shared';
import { Autocompletar, Icono } from '@/kit';
import { buscarMedicos, buscarPacientes, paciente as traerPaciente } from '../api';
import { cedulaRD, dr } from '../util';

/** Fuera del componente: si cambiara en cada render, la búsqueda se repetiría y la lista se volvería a abrir tras elegir. */
const SIN = () => <div className="sw3-ac-vacio">Sin resultados</div>;

/** Médico emisor y paciente (_initMedAutocomplete / _initPacAutocomplete / _renderPaciente). En edición el paciente no cambia. */
export function Medico({ med, fijo, poner }: { med: MedicoCert | null; fijo?: boolean; poner: (m: MedicoCert) => void }) {
  const [t, setT] = useState(med ? `${med.nombre} ${med.apellido}` : '');
  return (
    <div className="sw3-campo">
      <span className="sw3-sublbl"><Icono n="stethoscope" /> Médico emisor</span>
      {!fijo && <div className="sw3-buscar"><Icono n="search" />
        <Autocompletar<MedicoCert> texto={t} onTexto={setT} buscar={buscarMedicos} placeholder="Buscar médico por nombre o exequátur..." aria-label="Médico emisor"
          vacio={SIN}
          pintar={(m) => <div className="sw3-ac"><b>{`${dr(m.sexo)} ${m.nombre} ${m.apellido}`}</b>
            <small>{m.especialidad}{m.exequatur ? ` · Exq: ${m.exequatur}` : ''}{m.cmd ? ` · CMD: ${m.cmd}` : ''}</small></div>}
          elegir={(m) => { setT(`${m.nombre} ${m.apellido}`); poner(m); }} />
      </div>}
      {med && <div className="sw3-medinfo"><strong>{`${dr(med.sexo)} ${med.nombre} ${med.apellido}`}</strong>{med.especialidad && <span>{med.especialidad}</span>}</div>}
    </div>
  );
}

export function Paciente({ pac, editable, poner }: { pac: PacienteCert | null; editable: boolean; poner: (p: PacienteCert) => void }) {
  const [t, setT] = useState('');
  const elegir = async (id: number) => { const p = await traerPaciente(id).catch(() => null); if (p) { poner(p); setT(`${p.nombre}${p.apellido ? ` ${p.apellido}` : ''}`); } };
  const doc = pac?.cedula ? `Cédula: ${cedulaRD(pac.cedula)}` : pac?.pasaporte ? `Pasaporte: ${pac.pasaporte}` : 'Doc.: —';
  return (
    <div className="sw3-campo">
      {editable && <>
        <span className="sw3-sublbl"><Icono n="user-round" /> Paciente</span>
        <div className="sw3-buscar"><Icono n="search" />
          <Autocompletar<PacienteCert> texto={t} onTexto={setT} buscar={buscarPacientes} espera={300} placeholder="Escribir nombre o cédula..." aria-label="Paciente"
            vacio={SIN}
            pintar={(p) => <div className="sw3-ac sw3-ac--fila"><b>{`${p.nombre} ${p.apellido}`}</b>
              <small>{p.cedula || p.pasaporte || '—'} · {p.edad ?? '—'} años · {p.sexo === 'M' ? '♂' : '♀'}</small></div>}
            elegir={(p) => void elegir(p.id)} />
        </div>
      </>}
      {!editable && <span className="sw3-sublbl"><Icono n="user-round" /> Paciente</span>}
      {pac && <div className="sw3-pacinfo">
        <strong>{`${pac.nombre}${pac.apellido ? ` ${pac.apellido}` : ''}`}</strong>
        <span>{doc}</span><span>{pac.edad ?? '—'} años · {(pac.sexo || 'M') === 'M' ? '♂ Masculino' : '♀ Femenino'}</span>
      </div>}
    </div>
  );
}
export const cargarPaciente = traerPaciente;
