import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { PacienteBuscaEval } from '@ecovita/shared';
import { Autocompletar, Boton, Icono, Modal, iniciales, nf } from '@/kit';
import { buscarPacientes, crm } from './api';
import { colorSexo, documento, nombre } from './util';

/**
 * «Nueva evaluación» (crearPacienteParaEval del CRM): se busca al paciente (o se registra uno nuevo) y se confirma.
 * Luego se abre el formulario de la evaluación.
 */
export function ModalNueva({ abierto, onCerrar }: { abierto: boolean; onCerrar: () => void }) {
  const [pac, setPac] = useState<PacienteBuscaEval | null>(null);
  const nav = useNavigate();
  useEffect(() => { if (abierto) setPac(null); }, [abierto]);
  const crear = () => { if (!pac) return; onCerrar(); nav(crm.nueva(pac.id)); };
  const completar = () => { if (!pac?.solicitada) return; onCerrar(); nav(crm.editar(pac.solicitada.id)); };
  const datos = (p: PacienteBuscaEval) => [p.codigo, documento(p), p.edad != null ? `${p.edad} años` : ''].filter(Boolean).join(' · ');
  return (
    <Modal abierto={abierto} onCerrar={onCerrar} titulo="Nueva evaluación" icono="stethoscope" subtitulo="Busca al paciente; si no está registrado, regístralo primero."
      pie={<>
        <Link className="ck-btn ck-btn--ghost" to="/pacientes/nuevo" onClick={onCerrar}><Icono n="user-plus" /> Registrar paciente</Link>
        <div className="ck-modal__foot-r">
          <Boton variante="ghost" onClick={onCerrar}>Cancelar</Boton>
          {pac?.solicitada ? <><Boton variante="ghost" icono="plus" onClick={crear}>Crear otra</Boton>
            <Boton variante="primary" icono="calendar-check" onClick={completar}>Completar la solicitada</Boton></>
            : <Boton variante="primary" icono="plus" disabled={!pac} onClick={crear}>Sí, crear evaluación</Boton>}
        </div>
      </>}>
      <div className="em-nueva">
        {!pac ? <div className="ck-field">
          <label className="ck-label" htmlFor="emNuevaBuscar">Paciente</label>
          {/* Una sola zona con scroll (el cuerpo del modal): la lista de resultados crece dentro de él, sin scroll propio */}
          <div className="ck-search"><Icono n="search" />
            <Autocompletar<PacienteBuscaEval> id="emNuevaBuscar" type="search" placeholder="Nombre, cédula, pasaporte o código…" autoFocus autoComplete="off"
              buscar={buscarPacientes} elegir={setPac} vacio={(q) => `Ningún paciente coincide con «${q}».`}
              pintar={(p) => (<>
                <span className="ck-rec__ico ck-rec__ico--av" style={{ ['--k' as string]: colorSexo(p.sexo) }}>{iniciales(nombre(p))}</span>
                <div className="ck-ac__t"><b>{nombre(p)}</b><small>{datos(p)}</small></div>
                {p.evaluaciones > 0 && <span className="ck-tag"><Icono n="stethoscope" /> {nf(p.evaluaciones)}</span>}
              </>)} />
          </div>
          <span className="ck-hint">Escribe al menos 2 letras. ↑ ↓ para moverte y Enter para elegir.</span>
        </div>
        : <div className="em-elegido">
          <span className="ck-rec__ico ck-rec__ico--av" style={{ ['--k' as string]: colorSexo(pac.sexo) }}>{iniciales(nombre(pac))}</span>
          <div><b>{nombre(pac)}</b><small>{datos(pac) || 'Sin documento'}</small>
            <small>{pac.evaluaciones ? `${nf(pac.evaluaciones)} evaluación(es) anteriores` : 'Primera evaluación'}</small></div>
          <Boton variante="ghost" tamano="sm" icono="repeat" onClick={() => setPac(null)}>Cambiar</Boton>
        </div>}
        {pac?.solicitada && <p className="ck-hint em-solic"><Icono n="calendar-plus" /> Desde la Agenda ya hay una evaluación solicitada para este paciente
          (<span className="ck-code">{pac.solicitada.codigo}</span>): complétala en vez de crear otra.</p>}
      </div>
    </Modal>
  );
}
