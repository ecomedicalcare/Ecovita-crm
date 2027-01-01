import { useEffect, useState } from 'react';
import type { DatosPerfil, DatosPerfilEntrada } from '@ecovita/shared';
import { Apilado, Boton, Campo } from '@/kit';
import { guardarDatos } from './api';
import { CuentasExternas } from './CuentasExternas';
import { FotoCuenta } from './FotoCuenta';
import { PedirPassword } from './PedirPassword';
import { Caja, PIE } from './piezas';
import type { useAccion } from './useAccion';

/**
 * Pestaña Mis datos (tab-attributes → actualizar_perfil; Google y Microsoft en CuentasExternas): nombre completo (obligatorio, máx. 120),
 * correo y teléfono. Si cambias tu correo se pide tu contraseña y el nuevo empieza a valer al abrir el enlace que le llega.
 */
type Accion = ReturnType<typeof useAccion>;

export function MisDatos({ d, accion }: { d: DatosPerfil; accion: Accion }) {
  const u = d.usuario;
  const [f, setF] = useState({ nombre: u.nombre, email: u.email, telefono: u.telefono });
  const [ocupado, setOcupado] = useState(false);
  const [porConfirmar, setPorConfirmar] = useState('');
  const [pedir, setPedir] = useState<null | 'correo'>(null);
  useEffect(() => setF({ nombre: u.nombre, email: u.email, telefono: u.telefono }), [u.nombre, u.email, u.telefono]);

  const cambiaCorreo = f.email.trim().toLowerCase() !== u.email.toLowerCase();
  const sinCambios = f.nombre.trim() === u.nombre && !cambiaCorreo && f.telefono.trim() === u.telefono;

  const guardar = async (passwordActual?: string) => {
    setOcupado(true);
    const datos: DatosPerfilEntrada = { nombre: f.nombre, email: f.email, telefono: f.telefono, passwordActual };
    const r = await accion(() => guardarDatos(datos));
    setOcupado(false);
    if (!r) return;
    setPedir(null);
    if (cambiaCorreo) {
      setPorConfirmar(f.email.trim());
      setF((x) => ({ ...x, email: u.email }));
    }
  };
  const enviar = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!f.nombre.trim()) return;
    if (cambiaCorreo) setPedir('correo');
    else void guardar();
  };

  return (
    <Apilado>
      <FotoCuenta ruta={u.foto} />
      <Caja titulo="Información personal" onSubmit={enviar}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo className="sm:col-span-2" etiqueta="Nombre completo" obligatorio name="nombre" value={f.nombre} maxLength={120} onChange={(e) => setF({ ...f, nombre: e.target.value })} />
          <Campo etiqueta="Correo electrónico" obligatorio type="email" name="email" value={f.email} maxLength={190} onChange={(e) => setF({ ...f, email: e.target.value })}
            ayuda={cambiaCorreo ? 'Al guardar se te pedirá tu contraseña y te llegará un enlace al correo nuevo para confirmarlo.'
              : porConfirmar && porConfirmar.toLowerCase() !== u.email.toLowerCase() ? `Falta abrir el enlace que enviamos a ${porConfirmar}.` : undefined} />
          <Campo etiqueta="Teléfono" type="tel" name="telefono" value={f.telefono} maxLength={20} onChange={(e) => setF({ ...f, telefono: e.target.value })} />
          <Campo etiqueta="Usuario" value={`@${u.username}`} disabled ayuda="El usuario no se puede cambiar." />
        </div>
        <div className={PIE}>
          <Boton onClick={() => setF({ nombre: u.nombre, email: u.email, telefono: u.telefono })} disabled={sinCambios || ocupado}>
            Deshacer
          </Boton>
          <Boton variante="primary" icono="save" ocupado={ocupado} disabled={sinCambios || !f.nombre.trim()} onClick={() => enviar()}>
            Guardar cambios
          </Boton>
        </div>
      </Caja>

      <CuentasExternas d={d} accion={accion} />

      <PedirPassword
        abierto={pedir === 'correo'}
        titulo="Confirma el cambio de correo"
        detalle="Para cambiar tu correo escribe tu contraseña actual. A ese correo llegan los enlaces para recuperar tu cuenta."
        boton="Guardar cambios"
        onCerrar={() => setPedir(null)}
        onConfirmar={(pwd) => guardar(pwd)}
      />
    </Apilado>
  );
}
