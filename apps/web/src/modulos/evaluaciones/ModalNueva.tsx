import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { PacienteBuscaEval } from '@ecovita/shared';
import { Autocompletar, Boton, BotonEnlace, CajaBusqueda, CampoControl, Codigo, Icono, Modal, iniciales, nf } from '@/kit';
import { Aviso } from '@/components/ecognia/Bloques';
import { Insignia } from '@/components/ecognia/Insignias';
import { Spinner } from '@/components/ui/spinner';
import { ModalNuevoPaciente } from '../pacientes/form/ModalNuevoPaciente';
import type { Registrado } from '../pacientes/form/AccionesRapidas';
import { buscarPacientes, crm } from './api';
import { ELEGIDO, INICIALES } from './clases';
import { documento, nombre } from './util';

/**
 * «Nueva evaluación»: se busca al paciente (o se registra uno nuevo) y se confirma.
 * Luego se abre el formulario de la evaluación. «Registro rápido» abre el alta en 3 pasos (con lectura de la cédula o el
 * pasaporte) y, al registrarlo, un puente animado lleva directo al formulario con sus datos (pacientes-5).
 */
export function ModalNueva({ abierto, onCerrar, registrar = true }: { abierto: boolean; onCerrar: () => void; /** Puede crear pacientes. */ registrar?: boolean }) {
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
        <div className="flex flex-col items-center gap-4 py-6 text-center" role="status" aria-live="polite">
          <span className="grid size-16 place-items-center rounded-full bg-ok/12 text-ok-texto animable:animate-crecer [&_svg]:size-8"><Icono n="check" /></span>
          <div className="grid justify-items-center gap-2">
            <b className="text-base font-semibold break-words">{puente.nombreCompleto}</b>
            {puente.codigo && <Codigo>{puente.codigo}</Codigo>}
          </div>
          <span className="flex items-center gap-2 text-sm text-muted-foreground"><Spinner aria-hidden="true" /> Abriendo el formulario con sus datos…</span>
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
    <Modal abierto={abierto} onCerrar={onCerrar} titulo="Nueva evaluación" icono="stethoscope" subtitulo={registrar ? 'Busca al paciente; si no está registrado, regístralo primero.' : 'Busca al paciente ya registrado.'}
      pie={<>
        {!pac && registrar && <><Boton variante="soft" icono="scan-text" onClick={() => setRapido(true)}>Registro rápido</Boton>
          <BotonEnlace variante="ghost" icono="file-plus-2" href="/pacientes/nuevo" onClick={onCerrar}>Formulario completo</BotonEnlace></>}
        <span className="flex-1 max-sm:hidden" />
        <Boton variante="ghost" onClick={onCerrar}>Cancelar</Boton>
        {pac?.solicitada ? <><Boton variante="ghost" icono="plus" onClick={crear}>Crear otra</Boton>
          <Boton variante="primary" icono="calendar-check" onClick={completar}>Completar la solicitada</Boton></>
          : <Boton variante="primary" icono="plus" disabled={!pac} onClick={crear}>Crear evaluación</Boton>}
      </>}>
      <div className="flex min-h-40 flex-col gap-4">
        {/* Una sola zona con scroll (el cuerpo del modal): la lista de resultados crece dentro de él, sin scroll propio */}
        {!pac ? <CampoControl etiqueta="Paciente" ayuda="Escribe al menos 2 letras. ↑ ↓ para moverte y Enter para elegir.">
          <CajaPaciente elegir={setPac} datos={datos} />
        </CampoControl>
        : <div className={ELEGIDO}>
          <span className={INICIALES} aria-hidden="true">{iniciales(nombre(pac))}</span>
          <div className="grid min-w-0 flex-1 basis-48 gap-1"><b className="font-semibold break-words">{nombre(pac)}</b>
            <span className="text-sm text-muted-foreground">{datos(pac) || 'Sin documento'}</span>
            <span className="text-sm text-muted-foreground">{pac.evaluaciones ? `${nf(pac.evaluaciones)} evaluación(es) anteriores` : 'Primera evaluación'}</span></div>
          <Boton variante="ghost" tamano="sm" icono="repeat" onClick={() => setPac(null)}>Cambiar</Boton>
        </div>}
        {pac?.solicitada && <Aviso tono="info" icono="calendar-plus" titulo="Ya tiene una evaluación solicitada desde la Agenda">
          Completa <Codigo>{pac.solicitada.codigo}</Codigo> en vez de crear otra.</Aviso>}
      </div>
    </Modal>
  );
}

/** Buscador de pacientes de este modal; recibe el id y la ayuda de `CampoControl`. */
function CajaPaciente({ elegir, datos, ...campo }: { elegir: (p: PacienteBuscaEval) => void; datos: (p: PacienteBuscaEval) => string; id?: string; 'aria-describedby'?: string }) {
  return (
    <CajaBusqueda>
      <Autocompletar<PacienteBuscaEval> {...campo} type="search" placeholder="Nombre, cédula, pasaporte o código…" autoFocus
        buscar={buscarPacientes} elegir={elegir} vacio={(q) => `Ningún paciente coincide con «${q}».`}
        pintar={(p) => (<span className="flex w-full min-w-0 items-center gap-2">
          <span className={INICIALES} aria-hidden="true">{iniciales(nombre(p))}</span>
          <span className="grid min-w-0 flex-1"><b className="font-semibold break-words">{nombre(p)}</b><small className="text-muted-foreground">{datos(p)}</small></span>
          {p.evaluaciones > 0 && <Insignia icono="stethoscope">{nf(p.evaluaciones)}<span className="sr-only"> evaluaciones</span></Insignia>}
        </span>)} />
    </CajaBusqueda>
  );
}
