import { useState } from 'react';
import type { AccionUsuario, DatosPerfil } from '@ecovita/shared';
import { Boton, Icono, confirmar } from '@/kit';
import type { useAccion } from '../useAccion';
import { accionUsuario } from './api';
import { PasswordTemporal } from './PasswordTemporal';

/**
 * «Administrar cuenta» (perfil.php?id=X, solo superadministrador): contraseña temporal o enlace, forzar cambio,
 * desbloquear, quitar la verificación en dos pasos, cerrar sus sesiones, olvidar sus dispositivos, límite de
 * dispositivos y activar/desactivar. Todo lo que no se deshace pide confirmación.
 */
type Accion = ReturnType<typeof useAccion>;
interface Fila {
  ico: string;
  titulo: string;
  detalle: string;
  boton: string;
  peligro?: boolean;
  correr: () => void;
}

export function AdministrarCuenta({ d, accion }: { d: DatosPerfil; accion: Accion }) {
  const u = d.usuario;
  const s = d.seguridad;
  const [temporal, setTemporal] = useState(false);
  const hacer = (a: AccionUsuario) => accion(() => accionUsuario(u.id, a));
  const conConfirmar = (title: string, text: string, confirmButtonText: string, a: AccionUsuario) => async () => {
    if ((await confirmar({ title, text, confirmButtonText })).isConfirmed) await hacer(a);
  };

  const filas: Fila[] = [
    { ico: 'key-round', titulo: 'Contraseña temporal', detalle: 'Le asignas una; deberá cambiarla al entrar.', boton: 'Asignar', correr: () => setTemporal(true) },
    { ico: 'mail', titulo: 'Enlace para restablecer', detalle: `Llega a ${u.email}; vence en 2 horas y sirve una vez.`, boton: 'Enviar', correr: conConfirmar('¿Enviar el enlace?', `Se enviará a ${u.email}.`, 'Enviar enlace', { accion: 'enviar_enlace' }) },
    ...(!s.requiereCambio ? [{ ico: 'refresh-cw', titulo: 'Forzar cambio de contraseña', detalle: 'Se le pedirá en su próximo inicio o acción.', boton: 'Forzar', correr: conConfirmar('¿Forzar el cambio de contraseña?', 'Deberá elegir una nueva para seguir usando el sistema.', 'Forzar cambio', { accion: 'forzar_cambio' }) }] : []),
    ...(s.bloqueada || s.fallos7d > 0 ? [{ ico: 'lock-open', titulo: 'Desbloquear', detalle: s.bloqueada ? 'La cuenta está bloqueada por intentos fallidos.' : 'Reinicia el contador de intentos fallidos.', boton: 'Desbloquear', correr: () => void hacer({ accion: 'desbloquear' }) }] : []),
    ...(s.dosPasos ? [{ ico: 'smartphone', titulo: 'Quitar verificación en dos pasos', detalle: 'Para recuperar su cuenta si perdió el teléfono.', boton: 'Quitar', peligro: true, correr: conConfirmar('¿Quitar su verificación en dos pasos?', 'Se borran su secreto, sus códigos de respaldo y sus dispositivos de confianza, y se cierran sus sesiones.', 'Quitar 2FA', { accion: 'quitar_2fa' }) }] : []),
    { ico: 'log-out', titulo: 'Cerrar todas sus sesiones', detalle: 'También olvida sus dispositivos de confianza.', boton: 'Cerrar', peligro: true, correr: conConfirmar('¿Cerrar todas sus sesiones?', 'Se le desconectará de todos sus dispositivos.', 'Cerrar sesiones', { accion: 'cerrar_sesiones' }) },
    { ico: 'monitor-smartphone', titulo: 'Olvidar sus dispositivos de confianza', detalle: 'Volverán a pedirle el código de verificación.', boton: 'Olvidar', correr: conConfirmar('¿Olvidar sus dispositivos de confianza?', 'Volverá a pedirle el código al entrar.', 'Olvidar', { accion: 'olvidar_dispositivos' }) },
    u.activo
      ? { ico: 'user-x', titulo: 'Desactivar la cuenta', detalle: 'No podrá entrar; se cierran sus sesiones.', boton: 'Desactivar', peligro: true, correr: conConfirmar('¿Desactivar la cuenta?', `${u.nombre || u.username} no podrá entrar hasta que la actives de nuevo.`, 'Desactivar', { accion: 'estado', activo: false }) }
      : { ico: 'user-check', titulo: 'Activar la cuenta', detalle: 'Podrá volver a entrar.', boton: 'Activar', correr: () => void hacer({ accion: 'estado', activo: true }) },
  ];

  return (
    <section className="ck-card eco-pf-caja">
      <div className="eco-pf-caja__head">
        <span className="eco-pf-caja__ico" style={{ ['--k' as string]: '#dc2626' }}>
          <Icono n="user-cog" />
        </span>
        <div>
          <h3>Administrar cuenta</h3>
          <p className="ck-hint">Acciones del superadministrador; quedan en el registro de actividad.</p>
        </div>
      </div>
      <ul className="eco-pf-lista eco-pf-admin">
        {filas.map((f) => (
          <li key={f.titulo}>
            <span className="eco-pf-lista__ico"><Icono n={f.ico} /></span>
            <span className="eco-pf-lista__txt">
              <b>{f.titulo}</b>
              <small>{f.detalle}</small>
            </span>
            <Boton variante={f.peligro ? 'danger-ghost' : 'soft'} onClick={f.correr}>{f.boton}</Boton>
          </li>
        ))}
      </ul>
      <PasswordTemporal d={d} abierto={temporal} onCerrar={() => setTemporal(false)} accion={accion} />
    </section>
  );
}
