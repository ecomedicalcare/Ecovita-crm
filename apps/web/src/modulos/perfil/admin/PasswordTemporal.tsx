import { useEffect, useState } from 'react';
import type { DatosPerfil } from '@ecovita/shared';
import { Boton, Modal } from '@/kit';
import { CampoPassword } from '../seguridad/CampoPassword';
import type { useAccion } from '../useAccion';
import { accionUsuario } from './api';

/** Asignar una contraseña temporal (resetear_password_admin): con la política de la organización; deberá cambiarla al entrar. */
interface Props {
  d: DatosPerfil;
  abierto: boolean;
  onCerrar: () => void;
  accion: ReturnType<typeof useAccion>;
}

export function PasswordTemporal({ d, abierto, onCerrar, accion }: Props) {
  const [pwd, setPwd] = useState('');
  const [pwd2, setPwd2] = useState('');
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => {
    if (abierto) setPwd(''), setPwd2('');
  }, [abierto]);
  const u = d.usuario;
  const distintas = !!pwd2 && pwd !== pwd2;

  const enviar = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!pwd || pwd !== pwd2 || ocupado) return;
    setOcupado(true);
    const r = await accion(() => accionUsuario(u.id, { accion: 'password_temporal', password: pwd, confirmar: pwd2 }));
    setOcupado(false);
    if (r) onCerrar();
  };

  return (
    <Modal
      abierto={abierto}
      onCerrar={onCerrar}
      titulo="Asignar contraseña temporal"
      icono="key-round"
      tamano="sm"
      onSubmit={enviar}
      pie={
        <>
          <Boton onClick={onCerrar}>Cancelar</Boton>
          <Boton variante="primary" icono="key-round" ocupado={ocupado} disabled={!pwd || pwd !== pwd2} onClick={() => void enviar()}>
            Asignar
          </Boton>
        </>
      }
    >
      <p className="m-0 text-sm text-muted-foreground">
        Se cerrarán sus sesiones y, al entrar con esta contraseña, el sistema le pedirá elegir una nueva. Comunícasela en persona.
      </p>
      <CampoPassword etiqueta="Contraseña temporal" valor={pwd} onCambiar={setPwd} autoComplete="new-password" requisitos={d.requisitos} ctx={[u.username, u.email, u.nombre]} />
      <CampoPassword etiqueta="Confírmala" valor={pwd2} onCambiar={setPwd2} autoComplete="new-password" error={distintas} />
      {distintas && <p className="m-0 text-xs font-semibold text-destructive-texto" role="alert">Las contraseñas no coinciden.</p>}
    </Modal>
  );
}
