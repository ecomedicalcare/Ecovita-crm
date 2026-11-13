import { telonCerrar } from '@/lib/telon';
import { LOGO_ACCESO } from './useHojaAcceso';
import { useEffect, useRef, useState, type ClipboardEvent, type FormEvent, type KeyboardEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '@/auth/AuthContext';
import { leerPendiente, olvidarPendiente, pedir2fa, pedirConfig } from './api';
import { BotonAcceso, useAviso, useBoton, useEcg } from './piezas';
import { TarjetaAcceso } from './TarjetaAcceso';

/**
 * Segundo paso del login = verificar-2fa.php + verificar-2fa.js (Ronda 31): 6 casillas con avance y retroceso solos,
 * flechas, pegado y envío al escribir el sexto dígito; código de respaldo (XXXX-XXXX); «Confiar en este dispositivo N
 * días»; contador de los 5 minutos. Correcto → casillas verdes y entra; incorrecto → aviso con los intentos que quedan.
 */
export function PaginaVerificar2fa() {
  const { estado, iniciarSesion } = useAuth();
  const navegar = useNavigate();
  const [pendiente] = useState(leerPendiente);
  const [digitos, setDigitos] = useState<string[]>(Array(6).fill(''));
  const [respaldo, setRespaldo] = useState(false);
  const [codigoRespaldo, setCodigoRespaldo] = useState('');
  const [confiar, setConfiar] = useState(false);
  const [dias, setDias] = useState(0);
  const [marca, setMarca] = useState<'' | 'is-err' | 'is-verificando' | 'is-ok'>('');
  const [restante, setRestante] = useState(() => (pendiente ? Math.max(0, pendiente.expira - Math.floor(Date.now() / 1000)) : 0));
  const enviando = useRef(false);
  const cajas = useRef<(HTMLInputElement | null)[]>([]);
  const inRespaldo = useRef<HTMLInputElement>(null);
  const btn = useBoton('Verificar e ingresar');
  const { aviso, avisar, limpiar } = useAviso();
  const ecg = useEcg();

  useEffect(() => void pedirConfig().then((c) => setDias(c.confianzaDias)).catch(() => undefined), []);
  useEffect(() => cajas.current[0]?.focus(), []);
  useEffect(() => {
    if (!pendiente) return;
    const id = window.setInterval(() => {
      const r = Math.max(0, pendiente.expira - Math.floor(Date.now() / 1000));
      setRestante(r);
      if (r <= 0) {
        window.clearInterval(id);
        olvidarPendiente();
        navegar('/login?error=2fa_expirado', { replace: true });
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [pendiente, navegar]);

  if (estado === 'autenticado') return <Navigate to="/" replace />;
  if (!pendiente) return <Navigate to="/login" replace />;

  const malo = (msg: string) => {
    enviando.current = false;
    btn.poner(null);
    avisar('err', msg || 'Código incorrecto.');
    if (respaldo) {
      inRespaldo.current?.select();
      inRespaldo.current?.focus();
      return;
    }
    setMarca('');
    requestAnimationFrame(() => setMarca('is-err'));
    window.setTimeout(() => {
      setDigitos(Array(6).fill(''));
      cajas.current[0]?.focus();
    }, 420);
  };

  const verificar = async (codigo: string) => {
    if (enviando.current) return;
    enviando.current = true;
    if (!respaldo) setMarca('is-verificando');
    btn.poner('is-loading', 'Verificando…');
    let d;
    try {
      d = await pedir2fa({ pendiente: pendiente.token, codigo, confiar });
    } catch {
      return malo('No se pudo conectar con el servidor. Inténtalo de nuevo.');
    }
    if (d.ok) {
      limpiar();
      setMarca('is-ok');
      btn.poner('is-ok', 'Código correcto · entrando…');
      ecg.latir('is-ok');
      olvidarPendiente();
      window.setTimeout(() => {
        void telonCerrar(LOGO_ACCESO).then(() => {
          iniciarSesion(d);
          navegar(d.ir, { replace: true });
        });
      }, 450);
      return;
    }
    if (d.ir) {
      olvidarPendiente();
      navegar(d.ir, { replace: true });
      return;
    }
    malo('error' in d ? d.error : '');
  };

  const enviar = (e?: FormEvent, lista = digitos) => {
    e?.preventDefault();
    const codigo = respaldo ? codigoRespaldo.trim().toUpperCase() : lista.join('');
    if (!codigo || (!respaldo && codigo.length !== 6)) return setMarca('is-err');
    void verificar(codigo);
  };

  const poner = (texto: string, desde: number) => {
    const n = [...digitos];
    texto.split('').forEach((c, k) => {
      if (desde + k < 6) n[desde + k] = c;
    });
    setDigitos(n);
    cajas.current[Math.min(desde + texto.length, 5)]?.focus();
    if (n.every(Boolean)) enviar(undefined, n);
  };
  const escribir = (i: number, valor: string) => {
    const v = valor.replace(/\D/g, '');
    setMarca('');
    if (v.length > 1) return poner(v.slice(0, 6 - i), i); // autocompletado del sistema
    const n = [...digitos];
    n[i] = v.slice(0, 1);
    setDigitos(n);
    if (n[i] && i < 5) cajas.current[i + 1]?.focus();
    if (n.every(Boolean)) enviar(undefined, n);
  };
  const tecla = (i: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digitos[i] && i > 0) {
      e.preventDefault();
      const n = [...digitos];
      n[i - 1] = '';
      setDigitos(n);
      cajas.current[i - 1]?.focus();
    }
    if (e.key === 'ArrowLeft' && i > 0) (e.preventDefault(), cajas.current[i - 1]?.focus());
    if (e.key === 'ArrowRight' && i < 5) (e.preventDefault(), cajas.current[i + 1]?.focus());
  };
  const pegar = (e: ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const t = e.clipboardData.getData('text').replace(/\D/g, '');
    if (t) poner(t.slice(0, 6), 0);
  };
  const alternar = () => {
    const r = !respaldo;
    setRespaldo(r);
    window.setTimeout(() => (r ? inRespaldo.current : cajas.current[0])?.focus(), 0);
  };

  return (
    <TarjetaAcceso titulo="Verificación en dos pasos" icono="smartphone" sub="Abre tu app autenticadora y escribe el código de 6 dígitos. Si es correcto, entras solo." aviso={aviso} ecg={ecg.ref}>
      <form id="v2fForm" autoComplete="off" onSubmit={enviar} noValidate>
        <div style={{ display: 'grid', gap: 16 }}>
          <div className={`au-digits${marca ? ` ${marca}` : ''}`} id="v2fDigits" role="group" aria-label="Código de 6 dígitos" hidden={respaldo}>
            {digitos.map((d, i) => (
              <input
                key={i} ref={(el) => { cajas.current[i] = el; }} type="text" className={`au-digit v2f-digit${d ? ' v2f-filled' : ''}`}
                inputMode="numeric" pattern="[0-9]*" maxLength={1} autoComplete={i === 0 ? 'one-time-code' : 'off'} aria-label={`Dígito ${i + 1}`}
                value={d} onChange={(e) => escribir(i, e.target.value)} onKeyDown={(e) => tecla(i, e)} onFocus={(e) => e.target.select()} onPaste={pegar}
              />
            ))}
          </div>
          <div id="v2fBackupWrap" hidden={!respaldo}>
            <input
              ref={inRespaldo} type="text" id="v2fBackupInput" className="au-backup" placeholder="XXXX-XXXX" maxLength={9} autoComplete="off" aria-label="Código de respaldo"
              value={codigoRespaldo}
              onChange={(e) => {
                let v = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
                if (v.length > 4) v = `${v.slice(0, 4)}-${v.slice(4)}`;
                setCodigoRespaldo(v);
              }}
            />
          </div>
          {dias > 0 && (
            <label className="au-check" style={{ justifyContent: 'center' }}>
              <input type="checkbox" name="confiar" checked={confiar} onChange={(e) => setConfiar(e.target.checked)} />
              <span /> Confiar en este dispositivo {dias} días
            </label>
          )}
          <BotonAcceso estado={btn.estado} icono="shield-check" id="v2fSubmitBtn" conSpan={false} />
          <div className={`au-timer${restante <= 30 ? ' v2f-timer--warn' : ''}`} id="v2fTimer" hidden={marca === 'is-ok'}>
            El acceso pendiente vence en <strong id="v2fTimerValue">{`${Math.floor(restante / 60)}:${String(restante % 60).padStart(2, '0')}`}</strong>
          </div>
          <button type="button" className="au-plain-btn" id="v2fToggleModo" onClick={alternar}>
            {respaldo ? 'Usar el código de la app' : '¿Perdiste tu teléfono? Usa un código de respaldo'}
          </button>
        </div>
      </form>
      <p className="au-fine">Solo marca «confiar» en tu propio equipo, nunca en uno compartido.</p>
    </TarjetaAcceso>
  );
}
