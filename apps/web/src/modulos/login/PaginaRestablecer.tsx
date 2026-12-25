import { useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Icono } from '@/kit';
import { enviar, pedirConfig, type Requisitos, type RespuestaSimple } from './api';
import { CamposPassword, revisarPassword } from './CamposPassword';
import { BotonAcceso } from './piezas';
import { TarjetaAcceso } from './TarjetaAcceso';
import { useEnvioSimple } from './useEnvioSimple';
import { Button } from '@/components/ui/button';
import { FINO, TEXTO } from './clases';

/**
 * Elegir contraseña nueva con el enlace del correo (o activar la cuenta invitada) = restablecer-contrasena.php.
 * Si el enlace venció o ya se usó: «Enlace no válido» con «Pedir un enlace nuevo».
 */
type Datos = { valido: true; username: string; email: string; nombre: string } | { valido: false };

export function PaginaRestablecer() {
  const [params] = useSearchParams();
  const t = params.get('t') ?? '';
  const inv = params.has('invitacion');
  const [datos, setDatos] = useState<Datos | null>(null);
  const [req, setReq] = useState<Requisitos>({});
  const [pwd, setPwd] = useState('');
  const [pwd2, setPwd2] = useState('');
  const [malo, setMalo] = useState<'password' | 'password2' | null>(null);
  const { btn, aviso, avisar, ecg, enviar: enviarForm } = useEnvioSimple(inv ? 'Activar mi cuenta' : 'Guardar contraseña');

  useEffect(() => {
    void enviar<Datos>(`/api/auth/restablecer?t=${encodeURIComponent(t)}${inv ? '&invitacion=1' : ''}`).then(setDatos).catch(() => setDatos({ valido: false }));
    void pedirConfig().then((c) => setReq(c.req)).catch(() => undefined);
  }, [t, inv]);

  if (!datos) return null;
  if (!datos.valido) {
    return (
      <TarjetaAcceso titulo="Enlace no válido" icono="link-2-off" tono="err" sub="Este enlace venció o ya se usó." aviso={null}>
        <p className={TEXTO}>Por seguridad, cada enlace funciona una sola vez y por tiempo limitado. Puedes pedir uno nuevo en segundos.</p>
        <Button asChild className="h-12 w-full rounded-lg text-base font-bold">
          <Link to="/recuperar-contrasena">
            Pedir un enlace nuevo <Icono n="send" className="size-5" />
          </Link>
        </Button>
      </TarjetaAcceso>
    );
  }
  const ctx = [datos.username, datos.email, datos.nombre];
  const alEnviar = (e: FormEvent) => {
    e.preventDefault();
    const r = revisarPassword(pwd, pwd2, req, ctx);
    setMalo(r?.[0] ?? null);
    if (r) {
      avisar('err', r[1]);
      ecg.latir('is-error', 900);
      return;
    }
    void enviarForm(() => enviar<RespuestaSimple>('/api/auth/restablecer', { t, invitacion: inv, password: pwd, password2: pwd2 }));
  };

  return (
    <TarjetaAcceso
      titulo={inv ? 'Activa tu cuenta' : 'Elige una contraseña nueva'}
      icono={inv ? 'user-round-check' : 'key-round'}
      sub={inv ? `Hola, ${datos.nombre}. Elige la contraseña con la que entrarás.` : `Cuenta de ${datos.nombre} · usuario ${datos.username}`}
      aviso={aviso}
      hilo={ecg.estado}
    >
      <form noValidate onSubmit={alEnviar}>
        <input type="text" name="username" value={datos.username} autoComplete="username" hidden readOnly />
        <div className="grid gap-3.5">
          <CamposPassword req={req} ctx={ctx} valor={pwd} valor2={pwd2} setValor={setPwd} setValor2={setPwd2} error={malo} alEscribir={() => { setMalo(null); ecg.latir('is-rapido', 1600); }} />
          <BotonAcceso estado={btn.estado} icono="check" />
        </div>
      </form>
      {!inv && <p className={FINO}>Al guardar, se cerrarán las sesiones abiertas en todos tus dispositivos.</p>}
    </TarjetaAcceso>
  );
}
