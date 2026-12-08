import { useEffect, useState, type FormEvent } from 'react';
import { Navigate } from 'react-router-dom';
import type { LoginResponse } from '@ecovita/shared';
import { useAuth } from '@/auth/AuthContext';
import { Icono } from '@/kit';
import { api } from '@/lib/api';
import { pedirConfig, type Requisitos, type RespuestaSimple } from './api';
import { CamposPassword, revisarPassword } from './CamposPassword';
import { BotonAcceso, Campo } from './piezas';
import { TarjetaAcceso } from './TarjetaAcceso';
import { useEnvioSimple } from './useEnvioSimple';
import { VOLVER } from './clases';

/**
 * Paso obligatorio «Cambia tu contraseña» (temporal o vencida) = cambiar-contrasena.php: contraseña actual + nueva con
 * medidor + repetir. Al guardar sigue la sesión de este dispositivo (renovada, sin el paso pendiente) y se cierran
 * las demás. Debajo, «Cerrar sesión».
 */
export function PaginaCambiarContrasena() {
  const { usuario, iniciarSesion, salir } = useAuth();
  const [req, setReq] = useState<Requisitos>({});
  const [actual, setActual] = useState('');
  const [pwd, setPwd] = useState('');
  const [pwd2, setPwd2] = useState('');
  const [malo, setMalo] = useState<'actual' | 'password' | 'password2' | null>(null);
  const { btn, aviso, avisar, ecg, enviar } = useEnvioSimple('Guardar y continuar');
  useEffect(() => void pedirConfig().then((c) => setReq(c.req)).catch(() => undefined), []);

  const motivo = usuario?.pasos.cambiarPassword;
  if (!motivo) return <Navigate to="/" replace />;
  const ctx = [usuario.username, usuario.email, usuario.nombreCompleto];

  const alEnviar = (e: FormEvent) => {
    e.preventDefault();
    if (!actual.trim()) {
      setMalo('actual');
      avisar('err', `Revisa el campo «${motivo === 'vencida' ? 'Contraseña actual' : 'Contraseña temporal'}».`);
      ecg.latir('is-error', 900);
      return;
    }
    const r = revisarPassword(pwd, pwd2, req, ctx);
    setMalo(r?.[0] ?? null);
    if (r) {
      avisar('err', r[1]);
      ecg.latir('is-error', 900);
      return;
    }
    void enviar(
      () => api<RespuestaSimple & Partial<LoginResponse>>('/api/auth/cambiar-contrasena', { method: 'POST', body: JSON.stringify({ actual, password: pwd, password2: pwd2 }) }),
      // La sesión renovada (sin el paso pendiente) se aplica al terminar la animación, justo antes de seguir
      (d) => {
        const s = d as RespuestaSimple & Partial<LoginResponse>;
        if (s.accessToken && s.usuario && s.expiraEn !== undefined) window.setTimeout(() => iniciarSesion(s as LoginResponse), 650);
        else if (s.ir?.startsWith('/login')) window.setTimeout(() => void salir(), 650);
      },
    );
  };

  return (
    <TarjetaAcceso
      titulo="Cambia tu contraseña"
      icono={motivo === 'vencida' ? 'calendar-clock' : 'key-round'}
      tono="warn"
      sub={motivo === 'vencida' ? 'Tu contraseña venció. Elige una nueva para seguir trabajando.' : 'Estás usando una contraseña temporal. Elige la tuya para continuar.'}
      aviso={aviso}
      hilo={ecg.estado}
      volver={false}
    >
      <form noValidate onSubmit={alEnviar}>
        <input type="text" name="username" value={usuario.username} autoComplete="username" hidden readOnly />
        <div className="grid gap-3.5">
          <Campo
            id="auActual" icono="lock-keyhole" etiqueta={motivo === 'vencida' ? 'Contraseña actual' : 'Contraseña temporal'} type="password" name="actual"
            autoComplete="current-password" maxLength={200} required autoFocus ojo value={actual} error={malo === 'actual'}
            onChange={(e) => { setActual(e.target.value); setMalo(null); ecg.latir('is-rapido', 1600); }}
          />
          <CamposPassword req={req} ctx={ctx} valor={pwd} valor2={pwd2} setValor={setPwd} setValor2={setPwd2} error={malo === 'actual' ? null : malo} alEscribir={() => setMalo(null)} />
          <BotonAcceso estado={btn.estado} icono="arrow-right" />
        </div>
      </form>
      <a className={VOLVER} href="/login" data-no-progreso onClick={(e) => { e.preventDefault(); void salir(); }}>
        <Icono n="log-out" /> Cerrar sesión
      </a>
    </TarjetaAcceso>
  );
}
