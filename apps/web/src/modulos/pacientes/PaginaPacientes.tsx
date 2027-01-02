import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { esSuperAdmin, type FilaPaciente, type FiltrosPacientes } from '@ecovita/shared';
import { useNavigate } from 'react-router-dom';
import { AccionesCabecera, Boton, BotonEnlace, CabeceraPagina, Cargando, confirmar, EnVivo, FranjaResumen, hayCapaAbierta, money, nf, Pagina, Seccion, toast, useYaAbierto } from '@/kit';
import { avisarPapelera } from '../papelera/deshacer';
import { usePapeleraDe } from '../papelera/enlace';
import { useAuth } from '@/auth/AuthContext';
import { invalidar, useConsulta, useVista } from '@/lib/consulta';
import { useNavegacion } from '@/marco/navegacion';
import { useUrlPacientes } from './useUrlPacientes';
import * as api from './api';
import { Periodo } from './Periodo';
import { Filtros } from './Filtros';
import { ListaPacientes } from './ListaPacientes';
import { Pulso } from './Pulso';
import { VistaRapida } from './VistaRapida';
import { abrirFicha } from './ficha/transicion';
import { AccionesRapidas, type Registrado } from './form/AccionesRapidas';

// M4: las gráficas (Chart.js) y el alta bajan aparte, solo cuando se abren
const Analisis = lazy(() => import('./Analisis').then((m) => ({ default: m.Analisis })));
const ModalNuevoPaciente = lazy(() => import('./form/ModalNuevoPaciente').then((m) => ({ default: m.ModalNuevoPaciente })));

/**
 * Pacientes: cifras con su «Resumen» (pulso y gráficas en el panel lateral), filtros y la lista con sus acciones (vista
 * rápida, desactivar, papelera, exportar). En vivo: cada 20 s revisa si entró un paciente nuevo y avisa.
 * Ficha del módulo: docs/modulos/pacientes.md.
 */
const esc = (s: string) => s.replace(/[<>&"]/g, '');

export function PaginaPacientes() {
  const { puede: tiene, usuario } = useAuth();
  const papelera = usePapeleraDe('pacientes');
  const superadmin = esSuperAdmin(usuario?.rol);
  const puede = {
    editar: tiene('puede_editar_pacientes'), eliminar: tiene('puede_eliminar_pacientes'), crear: tiene('puede_crear_pacientes'),
    hc: tiene('puede_ver_historia_clinica'), crearHc: tiene('puede_crear_historia_clinica'), citas: tiene('puede_crear_citas'),
  };
  // Filtros y periodo se conservan al salir y volver (lib/consulta.ts)
  const [f, setF] = useVista('pacientes', api.FILTROS_INICIO);
  const [periodo, setPeriodo] = useVista('pacientes:periodo', '12s');
  const [sync, setSync] = useState(Date.now());
  const lista = useConsulta(api.claveLista(f), () => api.listar(f), { mantener: true });
  const { datos: s } = useConsulta(api.claveStats(periodo), () => api.stats(periodo), { mantener: true });
  const { datos: op } = useConsulta(api.CLAVE_OPCIONES, api.opciones, { frescoMs: 120_000 });
  const [rapida, setRapida] = useState<FilaPaciente | null>(null);
  const [nuevo, setNuevo] = useState(false);
  const nuevoYa = useYaAbierto(nuevo);
  const [registrado, setRegistrado] = useState<Registrado | null>(null);
  const navegar = useNavigate();
  const ancla = useRef<HTMLElement>(null);

  const poner = useCallback((c: Partial<FiltrosPacientes>) => setF((a) => ({ ...a, ...c, page: 'page' in c ? c.page! : 1 })), [setF]);
  const irChip = useCallback((chip: string) => {
    poner({ chip: chip as FiltrosPacientes['chip'] });
    ancla.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [poner]);
  const refrescar = useCallback(() => invalidar('/api/pacientes'), []);
  useUrlPacientes(f.chip, poner, puede.crear ? () => setNuevo(true) : null);
  const enApps = useNavegacion() === 'apps'; // map-4: «Nuevo paciente» y el formulario completo ya están en el menú propio de arriba

  // En vivo (pmPulso): si entró alguien nuevo, aviso y se refresca todo
  const maxId = useRef(0);
  useEffect(() => {
    const revisar = async () => {
      if (document.hidden || hayCapaAbierta()) return;
      try {
        const x = await api.pulso();
        if (maxId.current && x.maxId > maxId.current) {
          toast('info', x.ultimo ? `Nuevo paciente: ${x.ultimo.nombre}` : 'Entró un paciente nuevo.');
          refrescar();
        }
        maxId.current = Math.max(maxId.current, x.maxId);
        setSync(Date.now());
      } catch { /* sin red: se intenta en la próxima vuelta */ }
    };
    void revisar();
    const t = window.setInterval(() => void revisar(), 20_000);
    return () => window.clearInterval(t);
  }, [refrescar]);

  const responder = (r: Awaited<ReturnType<typeof api.papelera>>) => {
    if (r.success) avisarPapelera(r.mensaje, 'paciente', r.ids ?? []);
    else toast('error', r.error);
    refrescar();
    return r.success;
  };
  const desactivar = useCallback(async (p: FilaPaciente) => {
    const c = await confirmar({ title: '¿Desactivar este paciente?', html: `<b>${esc(p.nombreCompleto)}</b> dejará de aparecer en la lista y en las búsquedas.<br><small>Sus datos y su historia clínica se conservan.</small>`, icon: 'warning', confirmButtonText: 'Sí, desactivar' });
    if (!c.isConfirmed) return;
    try { responder(await api.desactivar(p.id)); } catch { toast('error', 'No se pudo conectar con el servidor.'); }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const aPapelera = useCallback(async (ids: number[], nombre?: string) => {
    const c = await confirmar({
      title: ids.length === 1 ? '¿Mover a la papelera?' : `¿Mover ${nf(ids.length)} pacientes a la papelera?`, icon: 'warning',
      html: `${nombre ? `<b>${esc(nombre)}</b> y su historia clínica` : 'Los pacientes seleccionados y sus historias clínicas'} saldrán de la lista.<br><small>Se pueden restaurar desde la Papelera.</small>`,
      input: 'text', inputPlaceholder: 'Motivo (opcional)', inputAttributes: { maxlength: '255' }, confirmButtonText: 'Mover a la papelera', confirmButtonColor: '#dc2626',
    });
    if (!c.isConfirmed) return false;
    try { return responder(await api.papelera(ids, String(c.value ?? ''))); } catch { toast('error', 'No se pudo conectar con el servidor.'); return false; }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // Carlos, 1-ene-2027: mientras el abogado valida los plazos, el superadministrador puede borrar pacientes de PRUEBA
  const borrarPrueba = useCallback(async (p: FilaPaciente) => {
    const c = await confirmar({
      title: '¿Borrar para siempre?', icon: 'warning', confirmButtonText: 'Borrar para siempre', confirmButtonColor: '#dc2626',
      html: `Solo para pacientes de <b>prueba</b>. Se borran <b>${esc(p.nombreCompleto)}</b> y todo lo suyo (citas, historia, estudios, documentos y archivos). No se puede deshacer.<br><small>Si tiene algo firmado o emitido, facturas o cobros, no se podrá.</small>`,
      input: 'text', inputLabel: 'Escribe su nombre completo para confirmar', inputPlaceholder: p.nombreCompleto, inputAttributes: { maxlength: '200', autocomplete: 'off' },
      inputValidator: (v) => (v.trim().replace(/\s+/g, ' ').toLowerCase() === p.nombreCompleto.trim().replace(/\s+/g, ' ').toLowerCase() ? null : 'El nombre no coincide.'),
    });
    if (!c.isConfirmed) return;
    try { toast('ok', (await api.borrarPrueba(p.id, String(c.value ?? ''))).msg); refrescar(); }
    catch (e) { toast('error', e instanceof Error ? e.message : 'No se pudo borrar.'); }
  }, [refrescar]);

  return (
    <Pagina clase="min-h-0 p-0">
      <CabeceraPagina icono="users-round" titulo="Pacientes" sub="El corazón de la clínica: cada expediente, su historia y lo que necesita atención hoy."
        acciones={<AccionesCabecera mas={[papelera]} celular={[puede.crear && { ico: 'file-plus-2', txt: 'Registrar con formulario completo', href: '/pacientes/nuevo' }]}>
          {puede.crear && !enApps && <BotonEnlace variante="ghost" icono="file-plus-2" href="/pacientes/nuevo">Registrar con formulario completo</BotonEnlace>}
          {puede.crear && !enApps && <Boton variante="primary" icono="zap" onClick={() => setNuevo(true)}>Nuevo paciente</Boton>}
        </AccionesCabecera>} />

      <FranjaResumen titulo="Pulso de los pacientes" meta={<EnVivo desde={sync} />} cifras={[
        { icono: 'users-round', etiqueta: 'Activos', valor: s ? nf(s.activos) : '—', serie: s?.serie.acumulado },
        { icono: 'trending-up', etiqueta: 'Nuevos este mes', valor: s ? `+${nf(s.nuevosMes)}` : '—', serie: s?.serie.altas },
        { icono: 'clipboard-check', etiqueta: 'Completitud', valor: s ? `${s.compProm} %` : '—' },
        { icono: 'clipboard-x', etiqueta: 'Incompletos', valor: s ? nf(s.incompletos) : '—', onClick: () => irChip('incompletos') },
        ...(s?.atencion.saldoN ? [{ icono: 'wallet', etiqueta: 'Con saldo', valor: nf(s.atencion.saldoN), titulo: `${money(s.atencion.saldoMonto)} por cobrar`, onClick: () => irChip('saldo') }] : []),
      ]}>
        {(cerrar) => <>
          <Pulso s={s} irChip={(c) => { cerrar(); irChip(c); }} />
          <Suspense fallback={<Cargando />}><Analisis s={s} periodo={<Periodo valor={periodo} poner={setPeriodo} />} /></Suspense>
        </>}
      </FranjaResumen>

      <Seccion ico="sliders-horizontal" titulo="Filtros" extra={<span className="text-xs text-muted-foreground">Se aplican a la tabla, al CSV y a las acciones masivas</span>} ancla={ancla}>
        <Filtros f={f} poner={poner} conteo={lista.datos?.conteo} op={op} />
      </Seccion>

      <Seccion ico="table-2" titulo="Expedientes" extra={<span className="text-xs text-muted-foreground">{lista.datos ? `${nf(lista.datos.total)} resultado${lista.datos.total === 1 ? '' : 's'}` : ''}</span>}>
        <ListaPacientes
          d={lista.datos} error={lista.error} recargar={lista.recargar} f={f} puede={puede} limpiar={() => poner({ ...api.FILTROS_INICIO, orden: f.orden })}
          irPagina={(page) => { poner({ page }); ancla.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}
          rapida={setRapida} abrir={(p) => abrirFicha(p.id, navegar)} editar={(p) => navegar(`/pacientes/${p.id}/editar`)} desactivar={(p) => void desactivar(p)} papelera={(p) => void aPapelera([p.id], p.nombreCompleto)}
          papeleraVarios={(ids) => aPapelera(ids)} borrarPrueba={superadmin ? (p) => void borrarPrueba(p) : undefined}
        />
      </Seccion>

      <VistaRapida p={rapida} onCerrar={() => setRapida(null)} puede={puede} />
      {nuevoYa && <Suspense fallback={null}><ModalNuevoPaciente abierto={nuevo} onCerrar={() => setNuevo(false)} onCreado={(p) => { setNuevo(false); setRegistrado(p); }} /></Suspense>}
      <AccionesRapidas p={registrado} onCerrar={() => setRegistrado(null)} />
    </Pagina>
  );
}
