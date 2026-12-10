import { useEffect, useState } from 'react';
import { ROLES_USUARIO, type DatosPerfil } from '@ecovita/shared';
import { Boton, Entrada, confirmar } from '@/kit';
import { etiquetaRol } from '@/marco/catalogo';
import type { useAccion } from '../useAccion';
import { guardarUsuario } from './api';
import { FotoCuenta } from '../FotoCuenta';

/**
 * Pestaña Datos del perfil de otra persona (actualizarUsuario): nombre, correo, teléfono y rol. No pide contraseña; si
 * cambia el correo se avisa al anterior; si cambia el rol se aplica la plantilla de permisos de ese rol.
 */
type Accion = ReturnType<typeof useAccion>;

export function DatosUsuario({ d, accion }: { d: DatosPerfil; accion: Accion }) {
  const u = d.usuario;
  const original = { nombre: u.nombre, email: u.email, telefono: u.telefono, rol: u.rol };
  const [f, setF] = useState(original);
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => setF({ nombre: u.nombre, email: u.email, telefono: u.telefono, rol: u.rol }), [u.nombre, u.email, u.telefono, u.rol]);

  const cambiaCorreo = f.email.trim().toLowerCase() !== u.email.toLowerCase();
  const cambiaRol = f.rol !== u.rol;
  const sinCambios = f.nombre.trim() === u.nombre && !cambiaCorreo && f.telefono.trim() === u.telefono && !cambiaRol;

  const guardar = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!f.nombre.trim() || sinCambios) return;
    if (cambiaRol) {
      const r = await confirmar({
        title: `¿Cambiar el rol a ${ROLES_USUARIO[f.rol as keyof typeof ROLES_USUARIO]}?`,
        text: 'Sus permisos se reemplazan por la plantilla de ese rol (Configuraciones › Roles). Lo que tenía personalizado se pierde.',
        confirmButtonText: 'Cambiar el rol',
      });
      if (!r.isConfirmed) return;
    }
    setOcupado(true);
    await accion(() => guardarUsuario(u.id, f));
    setOcupado(false);
  };

  return (
    <div className="eco-pf-pila">
    <FotoCuenta ruta={u.foto} usuarioId={u.id} />
    <form className="ck-card eco-pf-caja" onSubmit={(e) => void guardar(e)} noValidate>
      <div className="eco-pf-caja__head">
        <h3>Información de la cuenta</h3>
      </div>
      <div className="ck-grid">
        <label className="ck-field" style={{ gridColumn: '1 / -1' }}>
          <span className="ck-label">Nombre completo <span className="req">*</span></span>
          <Entrada name="nombre" value={f.nombre} maxLength={120} required onChange={(e) => setF({ ...f, nombre: e.target.value })} />
        </label>
        <label className="ck-field">
          <span className="ck-label">Correo electrónico <span className="req">*</span></span>
          <Entrada type="email" name="email" value={f.email} maxLength={190} required onChange={(e) => setF({ ...f, email: e.target.value })} />
          {cambiaCorreo && <span className="ck-hint">Se avisará a su correo anterior. Los enlaces de recuperación llegarán al nuevo.</span>}
        </label>
        <label className="ck-field">
          <span className="ck-label">Teléfono</span>
          <Entrada type="tel" name="telefono" value={f.telefono} maxLength={20} onChange={(e) => setF({ ...f, telefono: e.target.value })} />
        </label>
        <label className="ck-field">
          <span className="ck-label">Rol</span>
          <select className="ck-input" name="rol" value={f.rol} onChange={(e) => setF({ ...f, rol: e.target.value })}>
            {!(u.rol in ROLES_USUARIO) && <option value={u.rol}>{etiquetaRol(u.rol)}</option>}
            {Object.entries(ROLES_USUARIO).map(([v, t]) => (
              <option key={v} value={v}>{t}</option>
            ))}
          </select>
          <span className="ck-hint">{cambiaRol ? 'Al guardar se aplicará la plantilla de permisos de este rol.' : 'Debe quedar al menos un superadministrador activo.'}</span>
        </label>
        <label className="ck-field">
          <span className="ck-label">Usuario</span>
          <input className="ck-input" value={`@${u.username}`} disabled />
          <span className="ck-hint">El usuario no se puede cambiar.</span>
        </label>
      </div>
      <div className="eco-pf-pie">
        <Boton onClick={() => setF(original)} disabled={sinCambios || ocupado}>Deshacer</Boton>
        <Boton variante="primary" icono="save" ocupado={ocupado} disabled={sinCambios || !f.nombre.trim()} onClick={() => void guardar()}>
          Guardar cambios
        </Boton>
      </div>
    </form>
    </div>
  );
}
