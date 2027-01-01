import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Icono } from '@/kit';
import { enviar } from './api';
import { TarjetaAcceso } from './TarjetaAcceso';
import { Button } from '@/components/ui/button';
import { TEXTO } from './clases';

/**
 * Confirmar el correo de «Solicitar acceso», o el correo nuevo pedido en Mi perfil = verificar-correo.php: muestra el correo y el nombre y, con «Confirmar mi
 * correo», lo confirma y vuelve al login con el aviso. Si el enlace venció o ya se usó: «Enlace no válido».
 */
type Datos = { valido: true; email: string; nombre: string; cambio?: true } | { valido: false };

export function PaginaVerificarCorreo() {
  const [params] = useSearchParams();
  const t = params.get('t') ?? '';
  const navegar = useNavigate();
  const [datos, setDatos] = useState<Datos | null>(null);
  const [enviando, setEnviando] = useState(false);
  useEffect(() => void enviar<Datos>(`/api/auth/verificar-correo?t=${encodeURIComponent(t)}`).then(setDatos).catch(() => setDatos({ valido: false })), [t]);

  if (!datos) return null;
  if (!datos.valido) {
    return (
      <TarjetaAcceso titulo="Enlace no válido" icono="mail-x" tono="err" sub="Este enlace de confirmación venció o ya se usó." aviso={null}>
        <p className={TEXTO}>Si pediste acceso y ya confirmaste tu correo, solo falta que un administrador apruebe tu solicitud. Si venció, vuelve a pedir el acceso o, si estabas cambiando tu correo, pide el cambio otra vez en Mi perfil.</p>
      </TarjetaAcceso>
    );
  }
  const confirmar = async (e: FormEvent) => {
    e.preventDefault();
    if (enviando) return;
    setEnviando(true);
    const r = await enviar<{ success: boolean; ir?: string }>('/api/auth/verificar-correo', { t }).catch(() => ({ success: false }) as { success: boolean; ir?: string });
    if (r.success && r.ir) navegar(r.ir, { replace: true });
    else setDatos({ valido: false });
  };
  return (
    <TarjetaAcceso titulo="Confirma tu correo" icono="mail-check" tono="ok" sub={datos.email} aviso={null}>
      <p className={TEXTO}>
        Hola, <strong>{datos.nombre}</strong>. {datos.cambio ? 'Confirma que este correo es tuyo y será el de tu cuenta.' : 'Confirma que este correo es tuyo para enviar tu solicitud de acceso al administrador.'}
      </p>
      <form onSubmit={confirmar}>
        <Button type="submit" aria-busy={enviando || undefined} className="h-12 w-full rounded-lg text-base font-bold aria-busy:pointer-events-none aria-busy:opacity-80">
          Confirmar mi correo <Icono n="check" className="size-5" />
        </Button>
      </form>
    </TarjetaAcceso>
  );
}
