import { useCallback, useEffect, useRef, useState } from 'react';
import type { FilaPaciente, FiltrosPacientes } from '@ecovita/shared';
import { Link, useNavigate } from 'react-router-dom';
import { AccionesCabecera, Boton, confirmar, FranjaResumen, Icono, money, nf, toast } from '@/kit';
import { useAuth } from '@/auth/AuthContext';
import { invalidar, useConsulta, useVista } from '@/lib/consulta';
import * as api from './api';
import { Analisis, Periodo } from './Analisis';
import { EnVivo, Seccion } from './Seccion';
import { Filtros } from './Filtros';
import { ListaPacientes } from './ListaPacientes';
import { Pulso } from './Pulso';
import { VistaRapida } from './VistaRapida';
import { AccionesRapidas, type Registrado } from './form/AccionesRapidas';
import { ModalNuevoPaciente } from './form/ModalNuevoPaciente';

/**
 * Pacientes: cifras con su «Resumen» (pulso y gráficas en el panel lateral), filtros y la lista con sus acciones (vista
 * rápida, desactivar, papelera, exportar). En vivo: cada 20 s revisa si entró un paciente nuevo y avisa.
 * Ficha del módulo: docs/modulos/pacientes.md.
 */
const esc = (s: string) => s.replace(/[<>&"]/g, '');
const hayCapas = () => !!document.querySelector('.ck-modal-ov.is-open, .ck-drawer-ov.is-open, .ck-menu:not([hidden]), .ck-modal-ov');

export function PaginaPacientes() {
  const { puede: tiene } = useAuth();
  const puede = {
    editar: tiene('puede_editar_pacientes'), eliminar: tiene('puede_eliminar_pacientes'), crear: tiene('puede_crear_pacientes'),
    hc: tiene('puede_ver_historia_clinica'), crearHc: tiene('puede_crear_historia_clinica'), citas: tiene('puede_crear_citas'),
    papelera: tiene('puede_ver_papelera_pacientes'),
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
  const [registrado, setRegistrado] = useState<Registrado | null>(null);
  const navegar = useNavigate();
  const ancla = useRef<HTMLElement>(null);

  const poner = useCallback((c: Partial<FiltrosPacientes>) => setF((a) => ({ ...a, ...c, page: 'page' in c ? c.page! : 1 })), [setF]);
  const irChip = useCallback((chip: string) => {
    poner({ chip: chip as FiltrosPacientes['chip'] });
    ancla.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [poner]);
  const refrescar = useCallback(() => invalidar('/api/pacientes'), []);

  // En vivo (pmPulso): si entró alguien nuevo, aviso y se refresca todo
  const maxId = useRef(0);
  useEffect(() => {
    const revisar = async () => {
      if (document.hidden || hayCapas()) return;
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
    if (r.success) toast('ok', r.mensaje);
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
      html: `${nombre ? `<b>${esc(nombre)}</b> y su historia clínica` : 'Los pacientes seleccionados y sus historias clínicas'} saldrán de la lista.<br><small>Se pueden restaurar desde la papelera.</small>`,
      input: 'text', inputPlaceholder: 'Motivo (opcional)', inputAttributes: { maxlength: '255' }, confirmButtonText: 'Mover a la papelera', confirmButtonColor: '#dc2626',
    });
    if (!c.isConfirmed) return false;
    try { return responder(await api.papelera(ids, String(c.value ?? ''))); } catch { toast('error', 'No se pudo conectar con el servidor.'); return false; }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="ck-page eco-pac" style={{ padding: 0, minHeight: 0 }}>
      <header className="ck-header">
        <div>
          <h1 className="ck-title"><span className="ck-title__ico"><Icono n="users-round" /></span> Pacientes</h1>
          <p className="ck-sub">El corazón de la clínica: cada expediente, su historia y lo que necesita atención hoy.</p>
        </div>
        <AccionesCabecera celular={[puede.crear && { ico: 'file-plus-2', txt: 'Registrar con formulario completo', href: '/pacientes/nuevo' }]}>
          {puede.crear && <Link to="/pacientes/nuevo" className="ck-btn ck-btn--ghost"><Icono n="file-plus-2" /> Registrar con formulario completo</Link>}
          {puede.crear && <Boton variante="primary" icono="zap" onClick={() => setNuevo(true)}>Nuevo paciente</Boton>}
        </AccionesCabecera>
      </header>

      <FranjaResumen titulo="Pulso de los pacientes" meta={<EnVivo desde={sync} />} cifras={[
        { icono: 'users-round', etiqueta: 'Activos', valor: s ? nf(s.activos) : '—', serie: s?.serie.acumulado },
        { icono: 'trending-up', etiqueta: 'Nuevos este mes', valor: s ? `+${nf(s.nuevosMes)}` : '—', serie: s?.serie.altas },
        { icono: 'clipboard-check', etiqueta: 'Completitud', valor: s ? `${s.compProm} %` : '—' },
        { icono: 'clipboard-x', etiqueta: 'Incompletos', valor: s ? nf(s.incompletos) : '—', onClick: () => irChip('incompletos') },
        ...(s?.atencion.saldoN ? [{ icono: 'wallet', etiqueta: 'Con saldo', valor: nf(s.atencion.saldoN), titulo: `${money(s.atencion.saldoMonto)} por cobrar`, onClick: () => irChip('saldo') }] : []),
      ]}>
        {(cerrar) => <>
          <Pulso s={s} irChip={(c) => { cerrar(); irChip(c); }} />
          <Analisis s={s} periodo={<Periodo valor={periodo} poner={setPeriodo} />} />
        </>}
      </FranjaResumen>

      <Seccion ico="sliders-horizontal" titulo="Filtros" extra={<span className="ck-hint">Se aplican a la tabla, al CSV y a las acciones masivas</span>} ancla={ancla}>
        <Filtros f={f} poner={poner} conteo={lista.datos?.conteo} op={op} />
      </Seccion>

      <Seccion ico="table-2" titulo="Expedientes" extra={<span className="ck-hint">{lista.datos ? `${nf(lista.datos.total)} resultado${lista.datos.total === 1 ? '' : 's'}` : ''}</span>}>
        <ListaPacientes
          d={lista.datos} error={lista.error} recargar={lista.recargar} f={f} puede={puede} limpiar={() => poner({ ...api.FILTROS_INICIO, orden: f.orden })}
          irPagina={(page) => { poner({ page }); ancla.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}
          rapida={setRapida} abrir={(p) => navegar(`/pacientes/${p.id}`)} editar={(p) => navegar(`/pacientes/${p.id}/editar`)} desactivar={(p) => void desactivar(p)} papelera={(p) => void aPapelera([p.id], p.nombreCompleto)}
          papeleraVarios={(ids) => aPapelera(ids)}
        />
      </Seccion>

      <VistaRapida p={rapida} onCerrar={() => setRapida(null)} puede={puede} />
      <ModalNuevoPaciente abierto={nuevo} onCerrar={() => setNuevo(false)} onCreado={(p) => { setNuevo(false); setRegistrado(p); }} />
      <AccionesRapidas p={registrado} onCerrar={() => setRegistrado(null)} />
    </div>
  );
}
