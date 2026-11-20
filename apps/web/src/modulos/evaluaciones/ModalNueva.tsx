import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { PacienteBuscaEval } from '@ecovita/shared';
import { Autocompletar, Boton, Icono, Modal, iniciales, nf } from '@/kit';
import { ModalNuevoPaciente } from '../pacientes/form/ModalNuevoPaciente';
import type { Registrado } from '../pacientes/form/AccionesRapidas';
import { buscarPacientes, crm } from './api';
import { colorSexo, documento, nombre } from './util';

/**
 * «Nueva evaluación» (crearPacienteParaEval del CRM): se busca al paciente (o se registra uno nuevo) y se confirma.
 * Luego se abre el formulario de la evaluación. «Registro rápido» abre el alta en 3 pasos (con lectura de la cédula o el
 * pasaporte) y, al registrarlo, un puente animado lleva directo al formulario con sus datos (pacientes-5).
 */
export function ModalNueva({ abierto, onCerrar }: { abierto: boolean; onCerrar: () => void }) {
  const [pac, setPac] = useState<PacienteBuscaEval | null>(null);
  const [rapido, setRapido] = useState(false);
  const [puente, setPuente] = useState<Registrado | null>(null);
  const nav = useNavigate();
  useEffect(() => { if (abierto) (setPac(null), setRapido(false), setPuente(null)); }, [abierto]);
  // El puente se ve un momento (el ✓ y la barra) y abre el formulario; sin animaciones, casi al instante
  useEffect(() => {
    if (!puente) return;
    const quieto = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const t = window.setTimeout(() => { onCerrar(); nav(`${crm.nueva(puente.id)}&nuevo=1`); }, quieto ? 250 : 1500);
    return () => window.clearTimeout(t);
  }, [puente, nav, onCerrar]);
  const crear = () => { if (!pac) return; onCerrar(); nav(crm.nueva(pac.id)); };
  const completar = () => { if (!pac?.solicitada) return; onCerrar(); nav(crm.editar(pac.solicitada.id)); };
  const datos = (p: PacienteBuscaEval) => [p.codigo, documento(p), p.edad != null ? `${p.edad} años` : ''].filter(Boolean).join(' · ');
  if (puente) {
    return (
      <Modal abierto={abierto} onCerrar={onCerrar} titulo="Paciente registrado" icono="user-check" subtitulo="Preparando su evaluación médica…">
        <div className="em-puente" role="status" aria-live="polite">
          <span className="em-puente__ok"><Icono n="check" /></span>
          <b>{puente.nombreCompleto}</b>
          {puente.codigo && <span className="ck-code">{puente.codigo}</span>}
          <span className="em-puente__flujo"><Icono n="user-round" /><i /><Icono n="stethoscope" /></span>
          <small>Abriendo el formulario de evaluación con sus datos…</small>
          <span className="em-puente__barra" aria-hidden="true"><i /></span>
        </div>
      </Modal>
    );
  }
  if (rapido) {
    return (
      <ModalNuevoPaciente abierto={abierto} onCerrar={() => setRapido(false)} titulo="Registro rápido"
        subtitulo="Registra al paciente (o lee su cédula o pasaporte): su evaluación se abre sola."
        onCreado={(p) => { setRapido(false); setPuente(p); }} onElegir={(idp) => { onCerrar(); nav(crm.nueva(idp)); }} />
    );
  }
  return (
    <Modal abierto={abierto} onCerrar={onCerrar} titulo="Nueva evaluación" icono="stethoscope" subtitulo="Busca al paciente; si no está registrado, regístralo primero."
      pie={<>
        <Boton variante="soft" icono="scan-text" onClick={() => setRapido(true)}>Registro rápido</Boton>
        <Link className="ck-btn ck-btn--ghost" to="/pacientes/nuevo" onClick={onCerrar}><Icono n="file-plus-2" /> Formulario completo</Link>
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
