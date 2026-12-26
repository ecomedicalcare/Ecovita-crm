import { useState } from 'react';
import type { PacienteBuscaPacs } from '@ecovita/shared';
import { Autocompletar, Boton, BotonIcono, CajaBusqueda, iniciales, Tarjeta } from '@/kit';
import { ModalNuevoPaciente } from '../../pacientes/form/ModalNuevoPaciente';
import * as api from '../api';
import { cedula, nombrePac } from '../comun/piezas';
import { SECCION, SECCION_T } from '../comun/clases';
import { Numero } from '../informe/Numero';

/** Iniciales del paciente en un círculo neutro (sin color por sexo: twm-pacs-b quita los colores fijos). */
const AVATAR = 'grid size-10 flex-none place-items-center rounded-full bg-card text-sm font-bold text-foreground ring-1 ring-border';

/** 1 · Paciente: buscador (↑ ↓ Enter Esc), alta rápida sin salir del formulario y el elegido con «Cambiar». */
const datos = (p: PacienteBuscaPacs) => [cedula(p.cedula) || (p.pasaporte ? `Pasaporte ${p.pasaporte}` : 'Sin documento'),
  p.edad != null ? `${p.edad} años` : '', p.sexo === 'F' ? 'Femenino' : p.sexo === 'M' ? 'Masculino' : ''].filter(Boolean).join(' · ');

export function PasoPaciente({ p, poner }: { p: PacienteBuscaPacs | null; poner: (p: PacienteBuscaPacs | null) => void }) {
  const [alta, setAlta] = useState(false);
  const elegirId = async (id: number) => { const x = await api.pacientePorId(id); if (x) poner(x); };
  return (
    <Tarjeta libre clase={SECCION}>
      <h2 className={SECCION_T}><Numero n={1} /> Paciente <span className="text-destructive-texto" aria-hidden="true">*</span></h2>
      {!p ? <div className="flex flex-wrap items-center gap-2">
        <CajaBusqueda icono="user-round-search" clase="min-w-0 flex-1 basis-72">
          <Autocompletar<PacienteBuscaPacs> id="pxBuscaPac" type="search" placeholder="Nombre, apellido, cédula o pasaporte…" autoComplete="off" aria-label="Buscar paciente"
            buscar={api.buscarPacientes} elegir={poner} vacio={(q) => `Sin resultados para «${q}».`}
            pintar={(x) => <><span className={AVATAR}>{iniciales(nombrePac(x))}</span>
              <span className="flex min-w-0 flex-1 flex-col"><b>{nombrePac(x)}</b><small className="text-xs text-muted-foreground">{datos(x)}</small></span></>} />
        </CajaBusqueda>
        <Boton variante="ghost" tamano="sm" icono="user-plus" onClick={() => setAlta(true)}>Paciente nuevo</Boton>
      </div>
      : <div className="flex min-w-0 items-center gap-4 rounded-lg border border-border bg-muted p-2 pl-4">
        <span className={AVATAR}>{iniciales(nombrePac(p))}</span>
        <div className="grid min-w-0 flex-1 gap-1"><b className="break-words">{nombrePac(p)}</b><small className="text-xs text-muted-foreground">{datos(p)}</small></div>
        <BotonIcono icono="x" etiqueta="Cambiar paciente" onClick={() => poner(null)} />
      </div>}
      <ModalNuevoPaciente abierto={alta} onCerrar={() => setAlta(false)} titulo="Paciente nuevo" subtitulo="Regístralo (o lee su cédula o pasaporte): queda elegido para este estudio."
        onCreado={(r) => { setAlta(false); void elegirId(r.id); }} onElegir={(id) => { setAlta(false); void elegirId(id); }} />
    </Tarjeta>
  );
}
