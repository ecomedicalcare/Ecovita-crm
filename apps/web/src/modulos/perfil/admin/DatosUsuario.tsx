import { useEffect, useState } from 'react';
import { ROLES_USUARIO, type DatosPerfil } from '@ecovita/shared';
import { Apilado, Boton, Campo, Seleccion, confirmar } from '@/kit';
import { etiquetaRol } from '@/marco/catalogo';
import type { useAccion } from '../useAccion';
import { guardarUsuario } from './api';
import { FotoCuenta } from '../FotoCuenta';
import { Caja, PIE } from '../piezas';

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
    <Apilado>
      <FotoCuenta ruta={u.foto} usuarioId={u.id} />
      <Caja titulo="Información de la cuenta" onSubmit={(e) => void guardar(e)}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo className="sm:col-span-2" etiqueta="Nombre completo" obligatorio name="nombre" value={f.nombre} maxLength={120} onChange={(e) => setF({ ...f, nombre: e.target.value })} />
          <Campo etiqueta="Correo electrónico" obligatorio type="email" name="email" value={f.email} maxLength={190} onChange={(e) => setF({ ...f, email: e.target.value })}
            ayuda={cambiaCorreo ? 'Se avisará a su correo anterior. Los enlaces de recuperación llegarán al nuevo.' : undefined} />
          <Campo etiqueta="Teléfono" type="tel" name="telefono" value={f.telefono} maxLength={20} onChange={(e) => setF({ ...f, telefono: e.target.value })} />
          <Seleccion etiqueta="Rol" name="rol" valor={f.rol} onCambiar={(v) => setF({ ...f, rol: v })}
            ayuda={cambiaRol ? 'Al guardar se aplicará la plantilla de permisos de este rol.' : 'Debe quedar al menos un superadministrador activo.'}
            opciones={[...(!(u.rol in ROLES_USUARIO) ? [{ valor: u.rol, etiqueta: etiquetaRol(u.rol) }] : []), ...Object.entries(ROLES_USUARIO).map(([v, t]) => ({ valor: v, etiqueta: t }))]} />
          <Campo etiqueta="Usuario" value={`@${u.username}`} disabled ayuda="El usuario no se puede cambiar." />
        </div>
        <div className={PIE}>
          <Boton onClick={() => setF(original)} disabled={sinCambios || ocupado}>Deshacer</Boton>
          <Boton variante="primary" icono="save" ocupado={ocupado} disabled={sinCambios || !f.nombre.trim()} onClick={() => void guardar()}>
            Guardar cambios
          </Boton>
        </div>
      </Caja>
    </Apilado>
  );
}
