import { useEffect, useRef, useState } from 'react';
import { Boton, Campo, Modal } from '@/kit';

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
      sinAvisoCambios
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
      <div className="grid gap-4">
        <p className="m-0 text-sm text-muted-foreground">{detalle}</p>
        <Campo ref={campo} etiqueta="Tu contraseña actual" type="password" autoComplete="current-password" maxLength={200} value={pwd} onChange={(e) => setPwd(e.target.value)} />
      </div>
    </Modal>
  );
}
