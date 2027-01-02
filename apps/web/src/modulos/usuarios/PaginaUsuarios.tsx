import { useCallback, useEffect, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { useNavegacion } from '@/marco/navegacion';
import type { AccionUsuario, FilaUsuario, ListaUsuarios as Datos } from '@ecovita/shared';
import { AccionesCabecera, Boton, BotonEnlace, CabeceraPagina, Cargando, confirmar, Pagina, PestanasGoo, toast, type PestanaGoo } from '@/kit';
import { avisarPapelera } from '../papelera/deshacer';
import { usePapeleraDe } from '../papelera/enlace';
import { invalidar, useConsulta, useVista } from '@/lib/consulta';
import * as api from './api';
import { ACENTO } from './formato';
import { Kpis } from './Kpis';
import { ListaUsuarios } from './ListaUsuarios';
import { ModalTemporal } from './ModalTemporal';
import { ModalPermisos } from './ModalPermisos';
import { ModalPanel } from './ModalPanel';
import { ModalUsuario } from './ModalUsuario';
import { PanelesPerfil } from './PanelesPerfil';
import { Plantillas } from './Plantillas';
import { Solicitudes } from './Solicitudes';

/**
 * Gestión de usuarios = gestionar-usuarios.php (solo superadministrador): pulso, pestañas y la lista con sus acciones.
 * Usuarios (lista en vivo, nuevo/editar, menú de acciones, permisos de cada persona) · Solicitudes · Permisos por defecto · Paneles por perfil
 * (lo borrado va a la Papelera general del CRM, módulo «usuarios»). ?tab=usuarios|solicitudes|plantillas|paneles · ?permisos=ID abre el editor de permisos de esa persona. Ficha: docs/modulos/usuarios.md.
 */
const TABS = ['usuarios', 'solicitudes', 'plantillas', 'paneles'];

export function PaginaUsuarios() {
  const [params] = useSearchParams();
  const [tab, setTab] = useState(TABS.includes(params.get('tab') ?? '') ? params.get('tab')! : 'usuarios');
  // Los filtros se conservan al salir y volver; la lista sale de la caché y se actualiza por detrás
  const [f, setF] = useVista('usuarios', api.FILTROS_INICIO);
  const { datos: d, error, recargar } = useConsulta<Datos>(api.claveLista(f), () => api.listar(f), { mantener: true });
  const [modal, setModal] = useState<{ abierto: boolean; editando: FilaUsuario | null }>({ abierto: false, editando: null });
  const [temporal, setTemporal] = useState<FilaUsuario | null>(null);
  const abrirId = Number(params.get('permisos')) || 0;
  const [permisos, setPermisos] = useState<{ id: number; nombre: string } | null>(abrirId ? { id: abrirId, nombre: '' } : null);
  const cerrarPermisos = useCallback(() => setPermisos(null), []);
  // map-4: el menú propio de la vista Aplicaciones elige la sección (?tab=) y abre «Nuevo usuario» (?nuevo=1)
  const { key } = useLocation(), [, setParams] = useSearchParams(), enApps = useNavegacion() === 'apps';
  useEffect(() => {
    const t = params.get('tab');
    if (t && TABS.includes(t)) setTab(t);
    if (params.has('nuevo')) { setModal({ abierto: true, editando: null }); setParams((s) => { s.delete('nuevo'); return s; }, { replace: true }); }
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const [panel, setPanel] = useState<{ id: number; nombre: string } | null>(null);
  const refrescar = useCallback(() => invalidar('/api/usuarios'), []);

  const hacer = useCallback(
    async (u: FilaUsuario, a: AccionUsuario) => {
      try {
        const r = await api.accion(u.id, a);
        if (r.success) toast('ok', r.mensaje);
        else toast('error', r.error);
      } catch {
        toast('error', 'No se pudo conectar con el servidor.');
      }
      refrescar();
    },
    [refrescar],
  );
  const papelera = usePapeleraDe('usuarios');
  /** Mover a la papelera (GU.papelera): motivo opcional; se restaura desde la Papelera general. */
  const moverPapelera = useCallback(async (u: FilaUsuario) => {
    const r = await confirmar({
      title: '¿Mover a la papelera?', icon: 'warning',
      html: `<b>${(u.nombre || u.username).replace(/[<>&]/g, '')}</b> (@${u.username}) perderá el acceso al sistema.<br><small>Se puede restaurar desde la Papelera.</small>`,
      input: 'text', inputPlaceholder: 'Motivo (opcional)', inputAttributes: { maxlength: '255' },
      confirmButtonText: 'Mover a la papelera', confirmButtonColor: '#dc2626',
    });
    if (!r.isConfirmed) return;
    try {
      const x = await api.moverPapelera(u.id, String(r.value ?? ''));
      if (x.success) avisarPapelera(x.mensaje, 'usuario', [u.id], { alVolver: refrescar });
      else toast('error', x.error);
    } catch {
      toast('error', 'No se pudo conectar con el servidor.');
    }
    refrescar();
  }, [refrescar]);
  const alGuardar = async (mensaje: string, nuevo?: { id: number; rol: string; nombre: string }) => {
    const editando = modal.editando;
    setModal({ abierto: false, editando: null });
    refrescar();
    await confirmar({ icon: 'success', title: editando ? 'Guardado' : 'Usuario creado', text: mensaje, showCancelButton: false, confirmButtonText: 'Entendido' });
    if (nuevo && nuevo.rol !== 'superadmin') {
      const q = await confirmar({ title: '¿Ajustar sus permisos ahora?', text: 'Tiene los permisos por defecto de su rol.', icon: 'question', confirmButtonText: 'Sí, ver permisos', cancelButtonText: 'Así está bien' });
      if (q.isConfirmed) setPermisos({ id: nuevo.id, nombre: nuevo.nombre });
    }
  };

  const s = d?.stats;
  const pestanas: PestanaGoo[] = [
    { valor: 'usuarios', etiqueta: 'Usuarios', icono: 'users-round', color: ACENTO, contador: s?.total },
    { valor: 'solicitudes', etiqueta: 'Solicitudes', icono: 'inbox', color: '#d97706', contador: s?.pendientes, aviso: s?.pendientes ? 'warn' : undefined },
    { valor: 'plantillas', etiqueta: 'Permisos por defecto', icono: 'sliders-horizontal', color: '#0d9488' },
    { valor: 'paneles', etiqueta: 'Paneles por perfil', icono: 'layout-dashboard', color: ACENTO },
  ];

  return (
    <Pagina clase="min-h-0 p-0">
      <CabeceraPagina icono="users-round" titulo="Gestión de usuarios" sub="Quién tiene acceso, con qué rol y qué tan protegida está cada cuenta. Solo el superadministrador ve esta pantalla."
        acciones={<AccionesCabecera mas={[papelera]} celular={[{ ico: 'shield-half', txt: 'Reglas de seguridad', href: '/configuracion/seguridad?s=seguridad' }]}>
          <BotonEnlace icono="shield-half" href="/configuracion/seguridad?s=seguridad">Reglas de seguridad</BotonEnlace>
          {!enApps && <Boton variante={tab === 'usuarios' ? 'primary' : 'ghost'} icono="user-plus" onClick={() => setModal({ abierto: true, editando: null })}>Nuevo usuario</Boton>}
        </AccionesCabecera>} />
      <PestanasGoo
        pestanas={pestanas}
        activa={tab}
        onCambiar={setTab}
        url="tab"
        etiqueta="Secciones de Gestión de usuarios"
        entre={s ? <Kpis s={s} registroPublico={d.registroPublico} irSolicitudes={() => setTab('solicitudes')} /> : <Cargando n={2} />}
        paneles={{
          usuarios: (
            <ListaUsuarios d={d} error={error} f={f} setF={setF} recargar={recargar} hacer={(u, a) => void hacer(u, a)}
              editar={(u) => setModal({ abierto: true, editando: u })} temporal={setTemporal} permisos={(u) => setPermisos({ id: u.id, nombre: u.nombre || u.username })} panel={(u) => setPanel({ id: u.id, nombre: u.nombre || u.username })} papelera={moverPapelera} />
          ),
          solicitudes: <Solicitudes registroPublico={d?.registroPublico ?? true} />,
          plantillas: <Plantillas porRol={s?.porRol ?? {}} />,
          paneles: <PanelesPerfil />,
        }}
      />

      <ModalUsuario abierto={modal.abierto} editando={modal.editando} requisitos={d?.requisitos ?? {}} onCerrar={() => setModal({ abierto: false, editando: null })} onListo={(m, n) => void alGuardar(m, n)} />
      <ModalPermisos u={permisos} onCerrar={cerrarPermisos} />
      <ModalPanel u={panel} onCerrar={() => setPanel(null)} />
      <ModalTemporal u={temporal} requisitos={d?.requisitos ?? {}} onCerrar={() => setTemporal(null)}
        onListo={(m) => { setTemporal(null); toast('ok', m); refrescar(); }} />
    </Pagina>
  );
}
