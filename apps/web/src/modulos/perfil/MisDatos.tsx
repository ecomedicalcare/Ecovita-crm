import { useEffect, useState } from 'react';
import type { DatosPerfil, DatosPerfilEntrada } from '@ecovita/shared';
import { Boton, Entrada, Icono } from '@/kit';
import { guardarDatos } from './api';
import { CuentasExternas } from './CuentasExternas';
import { FotoCuenta } from './FotoCuenta';
import { PedirPassword } from './PedirPassword';
import type { useAccion } from './useAccion';

/**
 * Pestaña Mis datos (tab-attributes → actualizar_perfil; Google y Microsoft en CuentasExternas): nombre completo (obligatorio, máx. 120),
 * correo y teléfono. Si cambias tu correo se pide tu contraseña (los enlaces de recuperación llegan ahí).
 */
type Accion = ReturnType<typeof useAccion>;

export function MisDatos({ d, accion }: { d: DatosPerfil; accion: Accion }) {
  const u = d.usuario;
  const [f, setF] = useState({ nombre: u.nombre, email: u.email, telefono: u.telefono });
  const [ocupado, setOcupado] = useState(false);
  const [pedir, setPedir] = useState<null | 'correo'>(null);
  useEffect(() => setF({ nombre: u.nombre, email: u.email, telefono: u.telefono }), [u.nombre, u.email, u.telefono]);

  const cambiaCorreo = f.email.trim().toLowerCase() !== u.email.toLowerCase();
  const sinCambios = f.nombre.trim() === u.nombre && !cambiaCorreo && f.telefono.trim() === u.telefono;

  const guardar = async (passwordActual?: string) => {
    setOcupado(true);
    const datos: DatosPerfilEntrada = { nombre: f.nombre, email: f.email, telefono: f.telefono, passwordActual };
    const r = await accion(() => guardarDatos(datos));
    setOcupado(false);
    if (r) setPedir(null);
  };
  const enviar = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!f.nombre.trim()) return;
    if (cambiaCorreo) setPedir('correo');
    else void guardar();
  };

  return (
    <div className="eco-pf-pila">
      <FotoCuenta ruta={u.foto} />
      <form className="ck-card eco-pf-caja" onSubmit={enviar} noValidate>
        <div className="eco-pf-caja__head">
          <h3>Información personal</h3>
        </div>
        <div className="ck-grid">
          <label className="ck-field" style={{ gridColumn: '1 / -1' }}>
            <span className="ck-label">Nombre completo <span className="req">*</span></span>
            <Entrada name="nombre" value={f.nombre} maxLength={120} required onChange={(e) => setF({ ...f, nombre: e.target.value })} />
          </label>
          <label className="ck-field">
            <span className="ck-label">Correo electrónico <span className="req">*</span></span>
            <Entrada type="email" name="email" value={f.email} maxLength={190} required onChange={(e) => setF({ ...f, email: e.target.value })} />
            {cambiaCorreo && <span className="ck-hint">Al guardar se te pedirá tu contraseña y se avisará a tu correo anterior.</span>}
          </label>
          <label className="ck-field">
            <span className="ck-label">Teléfono</span>
            <Entrada type="tel" name="telefono" value={f.telefono} maxLength={20} onChange={(e) => setF({ ...f, telefono: e.target.value })} />
          </label>
          <label className="ck-field">
            <span className="ck-label">Usuario</span>
            <input className="ck-input" value={`@${u.username}`} disabled />
            <span className="ck-hint">El usuario no se puede cambiar.</span>
          </label>
        </div>
        <div className="eco-pf-pie">
          <Boton onClick={() => setF({ nombre: u.nombre, email: u.email, telefono: u.telefono })} disabled={sinCambios || ocupado}>
            Deshacer
          </Boton>
          <Boton variante="primary" icono="save" ocupado={ocupado} disabled={sinCambios || !f.nombre.trim()} onClick={() => enviar()}>
            Guardar cambios
          </Boton>
        </div>
      </form>

      <CuentasExternas d={d} accion={accion} />

      <PedirPassword
        abierto={pedir === 'correo'}
        titulo="Confirma el cambio de correo"
        detalle="Para cambiar tu correo escribe tu contraseña actual. A ese correo llegan los enlaces para recuperar tu cuenta."
        boton="Guardar cambios"
        onCerrar={() => setPedir(null)}
        onConfirmar={(pwd) => guardar(pwd)}
      />
    </div>
  );
}
