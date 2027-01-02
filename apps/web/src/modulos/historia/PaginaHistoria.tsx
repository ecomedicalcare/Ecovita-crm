import { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useNavegacion } from '@/marco/navegacion';
import { FILTROS_HC, type FilaHc } from '@ecovita/shared';
import { AccionesCabecera, Boton, CabeceraPagina, Pagina, Seccion, toast } from '@/kit';
import { usePapeleraDe } from '../papelera/enlace';
import { useConsulta, useVista } from '@/lib/consulta';
import { EnVivo } from '@/kit/Seccion';
import * as api from './api';
import { Lista, SeccionesHc } from './Lista';
import { Datalists } from './listas';
import { ModalCrear, type PedidoCrear } from './ModalCrear';
import { Pulso } from './Pulso';
import { rutaExp } from './rutas';


/**
 * Historia clínica, el archivo: pulso clínico en vivo, expedientes con filtros y «Nueva historia» / «Atender paciente».
 * El expediente abre en /historia-clinica/:id; las citas de hoy y la consulta se atienden en el Consultorio (fcu-2).
 * Ficha de paridad: docs/modulos/historia_clinica.md.
 */

export function PaginaHistoria() {
  const papelera = usePapeleraDe('historia');
  const navegar = useNavigate();
  const [f, setF] = useVista('historia', api.FILTROS_INICIO);
  const [crear, setCrear] = useState<PedidoCrear | null>(null);
  const [sync, setSync] = useState(Date.now());
  const { datos: op } = useConsulta(api.CLAVE_OPCIONES, api.opciones, { frescoMs: 120_000 });
  const res = useConsulta(api.CLAVE_RESUMEN, api.resumen, { cadaMs: 60_000, mantener: true });
  const lista = useConsulta(api.claveLista(f), () => api.listar(f), { mantener: true });
  useEffect(() => { if (res.datos) setSync(Date.now()); }, [res.datos]);
  // ?paciente= (desde Pacientes, Médicos o la Agenda): abre su historia o, si no tiene, ofrece crearla. ?vista= elige la
  // pestaña y queda en la dirección; ?crear=1 y ?atender=1 vienen del menú propio de la vista aplicaciones (map-4). Mira
  // `key` para responder también a un enlace sin salir de la página.
  const [params, setParams] = useSearchParams();
  const { key } = useLocation();
  useEffect(() => {
    const pid = Number(params.get('paciente')) || 0;
    const vista = params.get('vista');
    if (vista && (FILTROS_HC as readonly string[]).includes(vista)) poner({ filtro: vista });
    const accion = params.has('atender') ? { atender: true } : params.has('crear') ? {} : null;
    if (accion) { setCrear(accion); setParams(vista ? { vista } : {}, { replace: true }); }
    if (!pid) return;
    const nueva = params.get('nueva') === '1', cita = Number(params.get('cita')) || null;
    setParams({}, { replace: true });
    void api.pacientes('', pid).then(([p]) => {
      if (!p) return;
      if (p.hc_id) navegar(rutaExp(p.hc_id, nueva ? { nueva: true, cita } : {}), { replace: true });
      else setCrear({ paciente: { id: p.id, nombre: p.nombre, apellido: p.apellido }, consultar: nueva, cita });
    }).catch((e: Error) => toast('warn', `No se pudo abrir el expediente del paciente: ${e.message}`));
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  // La pestaña elegida → la dirección, para que el menú marque la que se ve
  useEffect(() => {
    if ((params.get('vista') ?? 'todos') === f.filtro || params.has('paciente')) return;
    setParams(f.filtro === 'todos' ? {} : { vista: f.filtro }, { replace: true });
  }, [f.filtro]); // eslint-disable-line react-hooks/exhaustive-deps

  const poner = useCallback((c: Partial<api.FiltrosHc>) => setF((a) => ({ ...a, ...c, p: 'p' in c ? c.p! : 1 })), [setF]);
  const abrir = useCallback((id: number, o?: Parameters<typeof rutaExp>[1]) => navegar(rutaExp(id, o)), [navegar]);
  const perm = op?.perm;
  const medico = !!op?.medico;
  const enApps = useNavegacion() === 'apps'; // map-4: «Nueva historia» y «Atender paciente» ya están en el menú propio
  return (
    <Pagina clase="min-h-0 p-0">
      <CabeceraPagina icono="folder-heart" titulo="Historia clínica"
        sub={<>El expediente acumulativo de cada paciente: consultas con su evolución, antecedentes, alergias, medicación, signos vitales y documentos.</>}
        acciones={<AccionesCabecera mas={[papelera]} celular={[perm?.crear && { ico: 'folder-plus', txt: 'Nueva historia', fn: () => setCrear({}) }]}>
          {perm?.crear && !enApps && <Boton icono="folder-plus" onClick={() => setCrear({})}>Nueva historia</Boton>}
          {perm?.consultar && !enApps && <Boton variante="primary" icono="stethoscope" onClick={() => setCrear({ atender: true })}>Atender paciente</Boton>}
        </AccionesCabecera>} />
      <SeccionesHc f={f} poner={poner} d={lista.datos} />

      <Seccion ico="activity" titulo="Pulso clínico" extra={<EnVivo desde={sync} />}>
        <Pulso d={res.datos} medico={medico} />
      </Seccion>

      <Lista
        f={f} poner={poner} d={lista.datos} cargando={lista.actualizando} error={lista.error} recargar={lista.recargar}
        medicos={op?.medicos ?? []} perm={{ consultar: !!perm?.consultar, pacientes: !!perm?.pacientes, agendar: !!perm?.agendar }}
        abrir={(r: FilaHc, o) => abrir(r.hc_id, o)} irPaciente={(pid) => navegar(`/pacientes/${pid}`)} agendar={(pid) => navegar(api.enCrm.agendar(pid))}
      />
      <ModalCrear pedido={crear} op={op} onCerrar={() => setCrear(null)} abrir={abrir} />
      <Datalists />
    </Pagina>
  );
}
