import { Link, useNavigate } from 'react-router-dom';
import type { AccionUsuario, FilaUsuario as Fila } from '@ecovita/shared';
import { BotonIcono, Celda, CeldaAcciones, CeldaPrincipal, Fila as FilaKit, Icono, abrirMenu, confirmar, hace } from '@/kit';
import { CajaIcono, Insignia } from '@/components/ecognia/Insignias';
import type { Tono } from '@/components/ecognia/tonos';
import { cn } from '@/lib/utils';
import { Burbuja } from '@/marco/cuenta/Burbuja';
import { conectado, rolInfo } from './formato';

/**
 * Una fila de la lista (gestionar-usuarios.js › GU.lista.fila): persona (Tú, Médico), rol, seguridad (2FA, Google,
 * bloqueo, cambio pendiente, invitación), actividad con sus dispositivos, estado y acciones. En tu propia fila solo
 * «Ver perfil». En celular la tabla pasa a tarjetas (data-label).
 */
interface Props {
  u: Fila;
  yo: number;
  hacer: (u: Fila, a: AccionUsuario) => void;
  editar: (u: Fila) => void;
  temporal: (u: Fila) => void;
  permisos: (u: Fila) => void;
  /** Gestionar usuario › «Panel principal» (Dashboard dash-5). */
  panel: (u: Fila) => void;
  papelera: (u: Fila) => Promise<void>;
}

/** Señal de seguridad: un ícono con su tono y la explicación al pasar el mouse o con el lector de pantalla. */
const Sg = ({ c, ico, t }: { c: Tono; ico: string; t: string }) => (
  <span title={t} role="img" aria-label={t} className={cn(c === 'neutro' && 'opacity-55')}><CajaIcono icono={ico} tono={c} tamano="sm" /></span>
);
const PEQUENO = 'flex items-center gap-1 text-xs text-muted-foreground [&_svg]:size-3.5';

export function FilaUsuario({ u, yo, hacer, editar, temporal, permisos, panel, papelera }: Props) {
  const navegar = useNavigate();
  const r = rolInfo(u.rol);
  const esYo = u.id === yo;
  const on = conectado(u.actividad);
  const pide = (title: string, text: string, a: AccionUsuario, peligro = false) => async () => {
    if ((await confirmar({ title, text, icon: peligro ? 'warning' : 'question', confirmButtonText: 'Sí, continuar' })).isConfirmed) hacer(u, a);
  };
  const menu = (btn: HTMLElement) =>
    abrirMenu(btn, [
      { txt: 'Enviar enlace para restablecer', ico: 'send', fn: pide('¿Enviarle un enlace?', `Llegará a ${u.email}. Elegirá su propia contraseña (vence en 2 horas).`, { accion: 'enviar_enlace' }) },
      { txt: 'Asignar contraseña temporal', ico: 'key-square', fn: () => temporal(u) },
      !esYo && { txt: 'Panel principal (Dashboard)', ico: 'layout-dashboard', fn: () => panel(u) },
      { txt: 'Pedirle una contraseña nueva', ico: 'repeat', fn: pide('¿Pedirle una contraseña nueva?', 'Tendrá que cambiarla en su próxima acción.', { accion: 'forzar_cambio' }) },
      u.invitacionPendiente && { txt: 'Reenviar invitación', ico: 'mail-plus', fn: () => hacer(u, { accion: 'reenviar_invitacion' }) },
      u.bloqueado && { txt: 'Desbloquear cuenta', ico: 'lock-open', fn: () => hacer(u, { accion: 'desbloquear' }) },
      u.dosfa && { txt: 'Quitar verificación en dos pasos', ico: 'smartphone', fn: pide('¿Quitar su verificación en dos pasos?', 'Solo si perdió su teléfono y sus códigos. Se cerrarán sus sesiones.', { accion: 'quitar_2fa' }, true) },
      u.sesiones > 0 && { txt: `Cerrar sus sesiones (${u.sesiones})`, ico: 'log-out', fn: pide('¿Cerrar todas sus sesiones?', 'Tendrá que volver a entrar en todos sus equipos.', { accion: 'cerrar_sesiones' }, true) },
      u.rol !== 'superadmin' && { txt: 'Restablecer permisos a su plantilla', ico: 'rotate-ccw', fn: pide('¿Volver a los permisos de su rol?', 'Se perderán los ajustes hechos a mano para esta persona.', { accion: 'aplicar_plantilla' }) },
      '-',
      u.activo
        ? { txt: 'Desactivar cuenta', ico: 'user-x', danger: true, fn: pide('¿Desactivar esta cuenta?', 'No podrá entrar y se cerrarán sus sesiones de inmediato.', { accion: 'estado', activo: false }, true) }
        : { txt: 'Activar cuenta', ico: 'user-round-check', fn: () => hacer(u, { accion: 'estado', activo: true }) },
      { txt: 'Mover a la papelera', ico: 'trash-2', danger: true, fn: () => void papelera(u) },
    ]);

  const lim = u.limite;
  const disp = u.sesiones || lim ? (lim ? `${u.sesiones} de ${lim} dispositivo${lim > 1 ? 's' : ''}` : `${u.sesiones} sesión(es) · sin límite`) : '';

  return (
    <FilaKit color={u.activo ? r[2] : 'var(--color-muted-foreground)'}>
      <CeldaPrincipal
        inicio={<span className={cn('flex-none', !u.activo && 'opacity-60')}><Burbuja nombre={u.nombre || u.username} foto={u.foto} punto={on} /></span>}
        nombre={<span className={cn(!u.activo && 'opacity-60')}>{u.nombre || u.username}</span>}
        junto={<>
          {esYo && <Insignia tono="info">Tú</Insignia>}
          {u.medico && <Link className="no-underline" to={`/medicos/${u.medico}`} title="Abrir su consultorio en Médicos" onClick={(e) => e.stopPropagation()}><Insignia icono="stethoscope">Médico</Insignia></Link>}
        </>}
        detalle={<span className="wrap-anywhere">@{u.username} · {u.email}</span>} />
      <Celda etiqueta="Rol"><span className={cn(!u.activo && 'opacity-60')}><Insignia color={r[2]} icono={r[1]}>{r[0]}</Insignia></span></Celda>
      <Celda etiqueta="Seguridad">
        <span className="flex flex-wrap gap-1">
          {u.dosfa ? <Sg c="ok" ico="smartphone" t="Verificación en dos pasos activa" />
            : <Sg c={u.dosfaExigida ? 'peligro' : 'neutro'} ico="smartphone" t={u.dosfaExigida ? 'Su rol exige verificación en dos pasos: la configurará al entrar' : 'Sin verificación en dos pasos'} />}
          {u.google && <Sg c="info" ico="globe" t="Puede entrar con Google" />}
          {u.bloqueado && <Sg c="peligro" ico="lock-keyhole" t="Bloqueada por intentos fallidos" />}
          {u.cambioPendiente && <Sg c="aviso" ico="key-round" t="Debe cambiar su contraseña al entrar" />}
          {u.invitacionPendiente && <Sg c="aviso" ico="mail" t="Aún no aceptó la invitación" />}
        </span>
      </Celda>
      <Celda etiqueta="Actividad">
        {on ? <Insignia tono="ok" punto>Conectado ahora</Insignia>
          : <span className="text-sm text-muted-foreground">{u.ultimoAcceso ? `Entró ${hace(u.ultimoAcceso)}` : u.invitacionPendiente ? 'Invitación enviada' : 'Nunca ha entrado'}</span>}
        {disp && (u.rol === 'superadmin' || esYo ? (
          <small className={PEQUENO} title="El superadministrador no tiene límite"><Icono n="monitor-smartphone" /> {disp}</small>
        ) : (
          <Link className={cn(PEQUENO, 'no-underline hover:text-primary hover:underline focus-visible:text-primary pointer-coarse:min-h-12')} to={`/perfil/${u.id}?tab=seguridad`} title={lim ? `Puede tener ${lim} dispositivo(s) a la vez. Toca para cambiarlo.` : 'Sin límite de dispositivos. Toca para cambiarlo.'}>
            <Icono n="monitor-smartphone" /> {disp}
          </Link>
        ))}
      </Celda>
      <Celda etiqueta="Estado"><Insignia tono={u.activo ? 'ok' : 'neutro'}>{u.activo ? 'Activa' : 'Inactiva'}</Insignia></Celda>
      <CeldaAcciones>
          <BotonIcono icono="user-round" etiqueta={`Ver perfil de ${u.nombre || u.username}`} onClick={() => navegar(esYo ? '/perfil' : `/perfil/${u.id}`)} />
          {!esYo && (
            <>
              <BotonIcono icono="pencil" etiqueta="Editar" onClick={() => editar(u)} />
              <BotonIcono
                icono="key-round"
                etiqueta={u.rol === 'superadmin' ? 'El superadministrador tiene todos los permisos' : 'Permisos'}
                disabled={u.rol === 'superadmin'}
                onClick={() => permisos(u)}
              />
              <BotonIcono icono="ellipsis-vertical" etiqueta="Más acciones" onClick={(e) => menu(e.currentTarget)} />
            </>
          )}
      </CeldaAcciones>
    </FilaKit>
  );
}
