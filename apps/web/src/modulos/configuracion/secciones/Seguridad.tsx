import { Link } from 'react-router-dom';
import { Icono, Interruptor, Rotulo } from '@/kit';
import { Fila, Tarjeta } from '../empresa/piezas';
import { MonitorSeg } from './MonitorSeg';
import { MarcoSeccion, useSeccion, type Seccion } from './useSeccion';
import './pacs.css';
import './legales.css';
import './seguridad.css';
import { AYUDA } from '../clases';

/**
 * Seguridad y accesos › Seguridad = pestaña «seguridad» del CRM (RONDA 12, solo superadministrador): el monitor en vivo y
 * las reglas para TODA la organización en dos columnas (acceso · credenciales). Son las claves que lee la política de
 * acceso de Ecognia (acceso/politica.ts): se aplican desde la próxima acción de cada persona.
 */
function Num({ s, k, l, min, max, h, div = 1, suf }: { s: Seccion; k: string; l: string; min: number; max: number; h: string; div?: number; suf: string }) {
  const v = Math.round(s.b<number>(k) / div);
  return (
    <label className="ck-field"><Rotulo>{l}</Rotulo>
      <span className="cfg-sufijo"><input type="number" className="ck-input" min={min} max={max} value={v} onChange={(e) => s.poner(k, Math.max(min, Math.min(max, Math.round(Number(e.target.value)) || min)) * div)} /><em>{suf}</em></span>
      <small className={AYUDA}>{h}</small></label>
  );
}
const sw = (s: Seccion, k: string, t: string, d: string) => <Fila key={k} titulo={t} desc={d}><Interruptor checked={s.b<boolean>(k)} onChange={(e) => s.poner(k, e.target.checked)} aria-label={t} /></Fila>;
const DOSFA: [string, string, string][] = [['ninguno', 'Nadie', 'Cada quien decide'], ['superadmin', 'Superadministrador', 'Recomendado como mínimo'],
  ['administradores', 'Administradores', 'Superadministrador y administradores'], ['todos', 'Todo el personal', 'Máxima protección de datos de pacientes']];

export function Seguridad() {
  const s = useSeccion('seguridad');
  return (
    <MarcoSeccion s={s} titulo="reglas de seguridad">{() => {
      const df = s.b<string>('seg_2fa_obligatorio');
      return <>
        <MonitorSeg />
        <div className="cfg-seg-cols">
          <div className="cfg-seg-col">
            <Tarjeta id="cfgSegSes" icono="timer" tinte="blue" titulo="Sesiones" desc="Cuándo se cierra una sesión abierta">
              <div className="cfg-seg-campos">
                <Num s={s} k="session_lifetime" l="Cerrar por inactividad" min={5} max={1440} div={60} suf="minutos" h="Sin usar el sistema durante este tiempo, hay que volver a entrar. Recomendado: 30–60." />
                <Num s={s} k="seg_sesion_max_horas" l="Duración máxima de una sesión" min={0} max={72} suf="horas" h="Aunque se use sin parar, se pide entrar de nuevo. 0 = sin tope. Recomendado: 12 (un turno)." />
                <Num s={s} k="seg_sesiones_default" l="Dispositivos a la vez por usuario (por defecto)" min={0} max={10} suf="dispositivos" h="1 = una sola sesión: al entrar desde otro equipo se cierra la anterior. 0 = sin límite. El superadministrador nunca tiene límite; se ajusta por persona en su perfil › Seguridad." />
              </div>
            </Tarjeta>
            <Tarjeta id="cfgSegInt" icono="shield-ban" tinte="rose" titulo="Protección contra intentos" desc="Frena a quien prueba contraseñas">
              <div className="cfg-seg-campos">
                <Num s={s} k="max_login_attempts" l="Intentos fallidos antes de bloquear la cuenta" min={3} max={20} suf="intentos" h="Cuentan la contraseña y el código de 2 pasos. Al bloquearse, se avisa por correo a la persona." />
                <Num s={s} k="login_timeout" l="Duración del bloqueo" min={1} max={1440} div={60} suf="minutos" h="Puede desbloquearse antes desde el monitor o desde su perfil." />
                <Num s={s} k="seg_ip_max_intentos" l="Fallos por red antes de frenarla (15 min)" min={5} max={200} suf="fallos" h="Detiene a quien prueba muchas cuentas distintas desde el mismo lugar. Recomendado: 20." />
              </div>
            </Tarjeta>
            <Tarjeta id="cfgSegCuentas" icono="user-round-check" tinte="emerald" titulo="Cuentas y avisos" desc="Solicitudes de acceso, recuperación y correos de seguridad">
              {sw(s, 'seg_registro_publico', 'Permitir «Solicitar acceso» en el login', 'La cuenta queda inactiva hasta que la apruebes en Usuarios › Solicitudes')}
              {sw(s, 'seg_avisar_registro', 'Avisarme de solicitudes nuevas', 'Correo a los superadministradores cuando alguien confirma su correo')}
              {sw(s, 'seg_avisar_cambios', 'Avisos de seguridad a cada persona', 'Correo cuando cambia su contraseña, su correo o su 2FA, o cuando se bloquea su cuenta')}
              <Num s={s} k="seg_reset_minutos" l="Vigencia del enlace «¿Olvidaste tu contraseña?»" min={10} max={120} suf="minutos" h="Funciona una sola vez. Los enlaces que envía el superadministrador duran 2 horas; las invitaciones, 72." />
              <Link className="cfg-seg-link" to="/configuracion/seguridad?s=permisos"><Icono n="users-round" /> Permisos por defecto de cada rol <Icono n="arrow-right" /></Link>
            </Tarjeta>
          </div>
          <div className="cfg-seg-col">
            <Tarjeta id="cfgSegPwd" icono="key-round" tinte="amber" titulo="Contraseñas" desc="Se aplican al crear, cambiar o restablecer cualquier contraseña">
              <div className="cfg-seg-campos">
                <Num s={s} k="pwd_min_length" l="Longitud mínima" min={8} max={64} suf="caracteres" h="Mínimo 8. Una frase larga es más segura que símbolos raros. Recomendado: 10–12." />
                <Num s={s} k="password_expiry_days" l="Pedir cambio cada" min={0} max={365} suf="días" h="0 = nunca (lo que recomiendan hoy las guías de seguridad, si hay 2 pasos activos)." />
              </div>
              {sw(s, 'pwd_require_uppercase', 'Mayúsculas y minúsculas', 'Al menos una de cada (A-z)')}
              {sw(s, 'pwd_require_numbers', 'Números', 'Al menos un dígito (0-9)')}
              {sw(s, 'pwd_require_special', 'Caracteres especiales', 'Al menos uno de: ! @ # $ % …')}
              {sw(s, 'seg_pwd_sin_datos', 'Sin datos personales', 'No puede contener el usuario, el nombre ni el correo. Siempre se rechazan las contraseñas más comunes.')}
              <PwdEjemplo s={s} />
            </Tarjeta>
            <Tarjeta id="cfgSeg2fa" icono="smartphone" tinte="violet" titulo="Verificación en dos pasos" desc="Código de una app del teléfono además de la contraseña">
              <Rotulo>Obligatoria para</Rotulo>
              <div className="cfg-dl-opts cfg-seg-2fa" role="radiogroup" aria-label="Verificación en dos pasos obligatoria para">{DOSFA.map(([v, t, d]) => (
                <button key={v} type="button" role="radio" aria-checked={df === v} className={`cfg-dl-opt${df === v ? ' is-on' : ''}`} onClick={() => s.poner('seg_2fa_obligatorio', v)}><b>{t}</b><small>{d}</small></button>))}</div>
              <small className={AYUDA}>Quien la necesite y no la tenga deberá configurarla al entrar: Ecognia no le deja seguir hasta hacerlo.</small>
              <Num s={s} k="seg_confianza_dias" l="«Confiar en este dispositivo» durante" min={0} max={90} suf="días" h="En ese equipo no se vuelve a pedir el código. 0 = pedirlo siempre." />
            </Tarjeta>
          </div>
        </div>
      </>;
    }}</MarcoSeccion>
  );
}

/** Ejemplo vivo: qué pide hoy una contraseña nueva con estas reglas. */
function PwdEjemplo({ s }: { s: Seccion }) {
  const r = [`${s.b<number>('pwd_min_length')}+ caracteres`, s.b<boolean>('pwd_require_uppercase') && 'A y a', s.b<boolean>('pwd_require_numbers') && '0-9', s.b<boolean>('pwd_require_special') && '! @ #', s.b<boolean>('seg_pwd_sin_datos') && 'sin datos personales'].filter(Boolean) as string[];
  return <p className="cfg-seg-pwd"><Icono n="key-square" /><span>Una contraseña nueva pide hoy: {r.map((x) => <b key={x} className="ck-chip">{x}</b>)}</span></p>;
}
