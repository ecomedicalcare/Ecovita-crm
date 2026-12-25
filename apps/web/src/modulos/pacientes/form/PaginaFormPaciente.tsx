import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import type { CoincidenciaDup, LecturaDoc, TipoDocLector } from '@ecovita/shared';
import { Boton, BotonEnlace, CabeceraPagina, Cargando, Codigo, Icono, Pagina, Vacio, confirmar, toast, useCambios } from '@/kit';
import { invalidar, useConsulta } from '@/lib/consulta';
import * as api from '../api';
import { ModalLector } from '../lector/ModalLector';
import { AccionesRapidas, type Registrado } from './AccionesRapidas';
import { aplicarLectura } from './alta/useAsistenteAlta';
import { FotoPaciente } from './FotoPaciente';
import { Carnet } from './Carnet';
import { AvisoDup, useDuplicados } from './Duplicados';
import { PasosIdentidad, PasosResto } from './Pasos';
import { VACIO, esMenor, progreso, type Form } from './util';
import { FOCO } from '../clases';
import { Kbd } from '@/components/ui/kbd';
import '@/estilos/modulos-propios.css';

/**
 * Formulario completo «carnet en vivo»: /pacientes/nuevo (?cita=ID si viene de la
 * Agenda) y /pacientes/:id/editar. Pasos a la izquierda, carnet y progreso a la derecha, aviso de duplicados en vivo,
 * Ctrl + Enter guarda. Al registrar, «¿Qué deseas hacer ahora?».
 */
export function PaginaFormPaciente() {
  const { id: idTxt } = useParams();
  const id = Number(idTxt) || 0;
  const [params] = useSearchParams();
  const cita = Number(params.get('cita')) || 0;
  const navegar = useNavigate();
  const { datos: guardado, error, recargar } = useConsulta(`/api/pacientes/${id}`, () => api.datos(id), { activa: !!id, frescoMs: 0 });
  const { datos: op } = useConsulta(api.CLAVE_OPCIONES, api.opciones, { frescoMs: 120_000 });
  const [f, setF] = useState<Form>(VACIO);
  const [listo, setListo] = useState(!id);
  const [ocupado, setOcupado] = useState(false);
  const [registrado, setRegistrado] = useState<Registrado | null>(null);
  const [lector, setLector] = useState(false);
  useEffect(() => {
    if (!guardado || listo) return;
    const { id: _i, codigo: _c, foto: _f, hcId: _h, ...resto } = guardado;
    setF(resto);
    setListo(true);
  }, [guardado, listo]);
  const poner = useCallback(<K extends keyof Form>(k: K, v: Form[K]) => setF((a) => ({ ...a, [k]: v })), []);
  const dup = useDuplicados(f, id);
  // M3: Cancelar y Volver preguntan si hay cambios sin guardar; al guardar, el foco va al primer obligatorio vacío
  const cambios = useCambios(f, listo, listo);
  const formRef = useRef<HTMLFormElement>(null);
  const { pct, texto, hecho } = useMemo(() => progreso(f, !!guardado?.foto), [f, guardado?.foto]);
  // Editar vuelve a su ficha (como el CRM); el alta vuelve a la lista
  const volver = id ? `/pacientes/${id}` : '/pacientes';

  const usar = async (c: CoincidenciaDup) => {
    if (cita) {
      const r = await api.vincularCita(cita, c.id).catch(() => null);
      if (r?.success) toast('ok', r.mensaje);
      else toast('error', r && !r.success ? r.error : 'No se pudo vincular la cita.');
    }
    navegar(`/pacientes/${c.id}`);
  };
  const guardar = async () => {
    if (!f.nombre.trim() || !f.apellido.trim()) {
      if (formRef.current) formRef.current.dataset.intento = '1';
      document.getElementById(f.nombre.trim() ? 'f_apellido' : 'f_nombre')?.focus();
      return toast('error', 'Escribe el nombre y el apellido del paciente.');
    }
    if (dup.bloquea) return toast('error', 'Ese documento ya lo tiene otro paciente. Usa ese expediente o corrige el documento.');
    if (!id && dup.coincidencias.length) {
      const c = dup.coincidencias[0]!;
      const r = await confirmar({ title: '¿Registrar de todos modos?', text: `Puede que ya exista: ${c.nombreCompleto}${c.codigo ? ` (${c.codigo})` : ''}. ${c.razon}.`, icon: 'warning', confirmButtonText: 'Sí, es otra persona' });
      if (!r.isConfirmed) return;
      dup.descartar(c.id);
    }
    setOcupado(true);
    try {
      const datos = { ...f, confirmarDuplicado: !id && (dup.confirmado || dup.coincidencias.length > 0), fromCita: cita };
      const r = id ? await api.editar(id, datos) : await api.crear(datos);
      if (!r.success) {
        if (r.duplicado) dup.poner(r.duplicado);
        toast('error', r.error);
        return;
      }
      invalidar('/api/pacientes');
      if (id) {
        toast('ok', r.mensaje);
        navegar(volver);
      } else setRegistrado({ id: r.id, nombreCompleto: r.nombreCompleto, codigo: r.codigo });
    } catch {
      toast('error', 'No se pudo conectar con el servidor.');
    } finally {
      setOcupado(false);
    }
  };

  const leido = (l: LecturaDoc, tipo: TipoDocLector) => {
    setF((a) => aplicarLectura(a, l, tipo));
    const n = l.dudosos.length;
    toast(n ? 'warn' : 'ok', n ? `Datos leídos. Revisa ${n === 1 ? '1 campo dudoso' : `${n} campos dudosos`} contra el documento.` : 'Datos leídos: compáralos con el documento.');
  };

  if (id && error) return <Vacio error icono="user-x" titulo={error} extra={<div className="flex flex-wrap justify-center gap-2">
    <Boton variante="soft" icono="refresh-cw" onClick={() => void recargar()}>Reintentar</Boton><BotonEnlace variante="ghost" href="/pacientes">Volver a Pacientes</BotonEnlace></div>} />;
  if (!listo) return <Cargando />;
  const props = { f, poner, hecho, onLeer: () => setLector(true), empresas: op?.empresas ?? [], seguros: op?.seguros ?? [], conHc: !!guardado?.hcId, nuevo: !id,
    aviso: <AvisoDup lista={dup.coincidencias} usar={(c) => void usar(c)} descartar={dup.descartar} /> };
  const pasos: [string, string, number | string][] = [['identidad', 'Identidad', 1], ['documento', 'Documento', 2]];
  if (esMenor(f)) pasos.push(['menor', 'Tutor', 'baby']);
  pasos.push(['contacto', 'Contacto', 3], ['clinico', 'Clínico', 4], ['notas', 'Notas', 5]);

  return (
    <Pagina clase="min-h-0 p-0">
      <div className="contents" onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') (e.preventDefault(), void guardar()); }}>
        <Link to={volver} onClick={(e) => { if (cambios.sucio) (e.preventDefault(), void cambios.cerrarCon(() => navegar(volver))); }} className={`inline-flex w-fit items-center gap-1.5 text-sm font-bold text-muted-foreground no-underline hover:text-primary ${FOCO}`}>
          <Icono n="arrow-left" /> {id ? 'Volver al expediente' : 'Volver a Pacientes'}
        </Link>
        <CabeceraPagina icono={id ? 'user-round-pen' : 'user-round-plus'} titulo={id ? 'Editar paciente' : 'Nuevo paciente'}
          sub={id ? <><Codigo>{guardado?.codigo}</Codigo> · {`${guardado?.nombre ?? ''} ${guardado?.apellido ?? ''}`}</>
            : 'Solo el nombre y el apellido son obligatorios. A la derecha ves el carnet del paciente completarse mientras escribes.'} />
        <form ref={formRef} className="grid grid-cols-form-carnet items-start gap-6" onSubmit={(e) => { e.preventDefault(); void guardar(); }} noValidate>
          <div className="grid min-w-0 gap-4">
            <PasosIdentidad {...props} />
            <PasosResto {...props} />
            <div className="sticky bottom-2 z-5 flex flex-wrap items-center justify-end gap-2 rounded-2xl border border-border bg-card p-3 shadow-card">
              <span className="mr-auto inline-flex items-center gap-1.5 text-xs text-muted-foreground max-sm:hidden"><Icono n="keyboard" /> <Kbd>Ctrl</Kbd> + <Kbd>Enter</Kbd> para guardar</span>
              <Boton variante="ghost" onClick={() => void cambios.cerrarCon(() => navegar(volver))}>Cancelar</Boton>
              <Boton type="submit" variante="primary" icono={id ? 'save' : 'user-round-plus'} ocupado={ocupado}>{id ? 'Guardar cambios' : 'Registrar paciente'}</Boton>
            </div>
          </div>
          <Carnet f={f} codigo={guardado?.codigo ?? null} foto={guardado?.foto ?? null} pct={pct} texto={texto} hecho={hecho} pasos={pasos}
            extra={id ? <FotoPaciente id={id} ruta={guardado?.foto ?? null} /> : undefined} />
        </form>
      </div>
      <ModalLector abierto={lector} tipoInicial={f.docTipo === 'pasaporte' ? 'pasaporte' : 'cedula'} onCerrar={() => setLector(false)} onLeido={leido} />
      <AccionesRapidas p={registrado} onCerrar={() => { const r = registrado; setRegistrado(null); navegar(r ? `/pacientes/${r.id}` : '/pacientes'); }} />
    </Pagina>
  );
}
