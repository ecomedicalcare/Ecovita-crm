import { useEffect, useState } from 'react';
import type { FilaUsuario } from '@ecovita/shared';
import { Boton, BotonIcono, Modal, toast } from '@/kit';
import { CampoPassword } from '../perfil/seguridad/CampoPassword';
import * as api from './api';

/**
 * «Asignar contraseña temporal» (GU.temporal): llega ya generada y segura; al asignarla se cierran sus sesiones, deberá
 * cambiarla al entrar y queda copiada en tu portapapeles para decírsela en persona (nunca por chat o correo).
 */
interface Props {
  u: FilaUsuario | null;
  requisitos: Record<string, [string, number | boolean]>;
  onCerrar: () => void;
  onListo: (mensaje: string) => void;
}

export function ModalTemporal({ u, requisitos, onCerrar, onListo }: Props) {
  const [pwd, setPwd] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const generar = () => void api.generarPassword().then(setPwd).catch(() => undefined);
  useEffect(() => {
    if (!u) return;
    setPwd('');
    generar();
  }, [u]);

  const asignar = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!u || !pwd || ocupado) return;
    setOcupado(true);
    try {
      const r = await api.accion(u.id, { accion: 'password_temporal', password: pwd, confirmar: pwd });
      if (!r.success) return toast('error', r.error);
      onListo(r.mensaje);
      navigator.clipboard?.writeText(pwd).then(() => toast('info', 'La contraseña quedó copiada en tu portapapeles.')).catch(() => undefined);
    } catch {
      toast('error', 'No se pudo conectar con el servidor.');
    } finally {
      setOcupado(false);
    }
  };

  return (
    <Modal
      abierto={!!u}
      onCerrar={onCerrar}
      titulo="Contraseña temporal"
      icono="key-square"
      tamano="sm"
      onSubmit={asignar}
      pie={
        <>
          <Boton onClick={onCerrar}>Cancelar</Boton>
          <Boton variante="primary" icono="key-round" ocupado={ocupado} disabled={!pwd} onClick={() => void asignar()}>Asignar</Boton>
        </>
      }
    >
      <p className="m-0 text-sm text-muted-foreground">
        Para <b>{u?.nombre || u?.username}</b>. Díselo en persona —nunca por chat o correo—. Al entrar deberá cambiarla y se cerrarán sus sesiones actuales.
      </p>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1"><CampoPassword etiqueta="Contraseña temporal" valor={pwd} onCambiar={setPwd} autoComplete="new-password" requisitos={requisitos} ctx={u ? [u.username, u.email, u.nombre] : []} /></div>
        <div className="flex gap-1 pt-6">
          <BotonIcono icono="wand-sparkles" etiqueta="Generar otra" onClick={generar} />
        </div>
      </div>
    </Modal>
  );
}
