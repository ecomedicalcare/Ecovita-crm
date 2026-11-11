import { useEffect, useRef, useState } from 'react';
import { Boton, Modal } from '@/kit';

/**
 * Confirmación con tu contraseña actual (reestructurado: en el CRM cada formulario traía su propio campo). Una sola
 * ventana para cambiar el correo, desactivar la verificación, generar códigos nuevos o desvincular Google.
 */
interface Props {
  abierto: boolean;
  titulo: string;
  detalle: string;
  boton: string;
  peligro?: boolean;
  onCerrar: () => void;
  onConfirmar: (password: string) => Promise<void>;
}

export function PedirPassword({ abierto, titulo, detalle, boton, peligro, onCerrar, onConfirmar }: Props) {
  const [pwd, setPwd] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const campo = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!abierto) return;
    setPwd('');
    window.setTimeout(() => campo.current?.focus(), 60);
  }, [abierto]);

  const enviar = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!pwd || ocupado) return;
    setOcupado(true);
    await onConfirmar(pwd);
    setOcupado(false);
  };

  return (
    <Modal
      abierto={abierto}
      onCerrar={onCerrar}
      titulo={titulo}
      icono="lock"
      tamano="sm"
      acento={peligro ? '#dc2626' : undefined}
      onSubmit={enviar}
      pie={
        <>
          <Boton onClick={onCerrar}>Cancelar</Boton>
          <Boton variante={peligro ? 'danger' : 'primary'} icono="shield-check" ocupado={ocupado} disabled={!pwd} onClick={() => void enviar()}>
            {boton}
          </Boton>
        </>
      }
    >
      <p className="ck-hint" style={{ marginTop: 0 }}>{detalle}</p>
      <label className="ck-field">
        <span className="ck-label">Tu contraseña actual</span>
        <input ref={campo} type="password" className="ck-input" autoComplete="current-password" maxLength={200} value={pwd} onChange={(e) => setPwd(e.target.value)} />
      </label>
    </Modal>
  );
}
