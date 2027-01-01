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
  /** Pide también el código de la app o uno de respaldo (quitar los dos pasos, códigos nuevos). */
  conCodigo?: boolean;
  onCerrar: () => void;
  onConfirmar: (password: string, codigo: string) => Promise<void>;
}

export function PedirPassword({ abierto, titulo, detalle, boton, peligro, conCodigo, onCerrar, onConfirmar }: Props) {
  const [pwd, setPwd] = useState('');
  const [codigo, setCodigo] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const campo = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!abierto) return;
    setPwd('');
    setCodigo('');
    window.setTimeout(() => campo.current?.focus(), 60);
  }, [abierto]);

  const falta = !pwd || (!!conCodigo && codigo.trim().length < 6);
  const enviar = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (falta || ocupado) return;
    setOcupado(true);
    await onConfirmar(pwd, codigo);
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
          <Boton variante={peligro ? 'danger' : 'primary'} icono="shield-check" ocupado={ocupado} disabled={falta} onClick={() => void enviar()}>
            {boton}
          </Boton>
        </>
      }
    >
      <div className="grid gap-4">
        <p className="m-0 text-sm text-muted-foreground">{detalle}</p>
        <Campo ref={campo} etiqueta="Tu contraseña actual" type="password" autoComplete="current-password" maxLength={200} value={pwd} onChange={(e) => setPwd(e.target.value)} />
        {conCodigo && <Campo etiqueta="Código de tu app o uno de respaldo" autoComplete="one-time-code" maxLength={20} value={codigo} onChange={(e) => setCodigo(e.target.value)} />}
      </div>
    </Modal>
  );
}
