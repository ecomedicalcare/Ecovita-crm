import { useState } from 'react';
import type { PacienteBuscaPacs } from '@ecovita/shared';
import { Autocompletar, Boton, BotonIcono, Icono, iniciales } from '@/kit';
import { ModalNuevoPaciente } from '../../pacientes/form/ModalNuevoPaciente';
import * as api from '../api';
import { cedula, colorSexo, nombrePac } from '../comun/piezas';

/** 1 · Paciente: buscador (↑ ↓ Enter Esc), alta rápida sin salir del formulario y el elegido con «Cambiar». */
const datos = (p: PacienteBuscaPacs) => [cedula(p.cedula) || (p.pasaporte ? `Pasaporte ${p.pasaporte}` : 'Sin documento'),
  p.edad != null ? `${p.edad} años` : '', p.sexo === 'F' ? 'Femenino' : p.sexo === 'M' ? 'Masculino' : ''].filter(Boolean).join(' · ');

export function PasoPaciente({ p, poner }: { p: PacienteBuscaPacs | null; poner: (p: PacienteBuscaPacs | null) => void }) {
  const [alta, setAlta] = useState(false);
  const elegirId = async (id: number) => { const x = await api.pacientePorId(id); if (x) poner(x); };
  return (
    <section className="ck-card px-sec">
      <h2 className="px-sec__t"><span className="px-num">1</span> Paciente <span className="req">*</span></h2>
      {!p ? <div className="px-ac">
        <div className="ck-search"><Icono n="user-round-search" />
          <Autocompletar<PacienteBuscaPacs> id="pxBuscaPac" type="search" placeholder="Nombre, apellido, cédula o pasaporte…" autoComplete="off" aria-label="Buscar paciente"
            buscar={api.buscarPacientes} elegir={poner} vacio={(q) => `Sin resultados para «${q}».`}
            pintar={(x) => <><span className="ck-rec__ico ck-rec__ico--av" style={{ ['--k' as string]: colorSexo(x.sexo) }}>{iniciales(nombrePac(x))}</span>
              <div className="ck-ac__t"><b>{nombrePac(x)}</b><small>{datos(x)}</small></div></>} />
        </div>
        <Boton variante="ghost" tamano="sm" icono="user-plus" onClick={() => setAlta(true)}>Paciente nuevo</Boton>
      </div>
      : <div className="ck-selected px-pacsel">
        <span className="ck-rec__ico ck-rec__ico--av" style={{ ['--k' as string]: colorSexo(p.sexo) }}>{iniciales(nombrePac(p))}</span>
        <div className="ck-selected__t"><b>{nombrePac(p)}</b><small>{datos(p)}</small></div>
        <BotonIcono icono="x" etiqueta="Cambiar paciente" onClick={() => poner(null)} />
      </div>}
      <ModalNuevoPaciente abierto={alta} onCerrar={() => setAlta(false)} titulo="Paciente nuevo" subtitulo="Regístralo (o lee su cédula o pasaporte): queda elegido para este estudio."
        onCreado={(r) => { setAlta(false); void elegirId(r.id); }} onElegir={(id) => { setAlta(false); void elegirId(id); }} />
    </section>
  );
}
