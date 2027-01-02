import { BotonEnlace, CampoNumero, Icono, Interruptor } from '@/kit';
import { GrupoOpciones, Opcion } from '@/components/ecognia/Chips';
import { Fila, Tarjeta } from '../empresa/piezas';
import { MonitorSeg } from './MonitorSeg';
import { MarcoSeccion, useSeccion, type Seccion } from './useSeccion';
import { AYUDA, FICHA } from '../clases';

/**
 * Seguridad y accesos › Seguridad = pestaña «seguridad» del CRM (RONDA 12, solo superadministrador): el monitor en vivo y
 * las reglas para TODA la organización en dos columnas (acceso · credenciales). Son las claves que lee la política de
 * acceso de Ecognia (acceso/politica.ts): se aplican desde la próxima acción de cada persona.
 */
function Num({ s, k, l, min, max, h, div = 1, suf }: { s: Seccion; k: string; l: string; min: number; max: number; h: string; div?: number; suf: string }) {
  const v = Math.round(s.b<number>(k) / div);
  return (
    <CampoNumero etiqueta={l} unidad={suf} min={min} max={max} ayuda={h} valor={v}
      onCambiar={(x) => s.poner(k, Math.max(min, Math.min(max, Math.round(Number(x)) || min)) * div)} />
  );
}
const sw = (s: Seccion, k: string, t: string, d: string) => <Fila key={k} titulo={t} desc={d}><Interruptor checked={s.b<boolean>(k)} onChange={(e) => s.poner(k, e.target.checked)} aria-label={t} /></Fila>;
const DOSFA: [string, string, string][] = [['ninguno', 'Nadie', 'Cada quien decide'], ['superadmin', 'Superadministrador', 'Solo quien tiene todos los permisos'],
  ['administradores', 'Administradores', 'Superadministrador y administradores. Recomendado como mínimo'], ['todos', 'Todo el personal', 'Máxima protección de datos de pacientes']];

export function Seguridad() {
  const s = useSeccion('seguridad');
  return (
    <MarcoSeccion s={s} titulo="seguridad">{() => {
      const df = s.b<string>('seg_2fa_obligatorio');
      return <>
        <MonitorSeg />
        <div className="grid min-w-0 grid-cols-1 items-start gap-4 lg:grid-cols-2">
          <div className="flex min-w-0 flex-col gap-4">
            <Tarjeta id="cfgSegSes" icono="timer" tinte="blue" titulo="Sesiones" desc="Cuándo se cierra una sesión abierta">
              <div className="grid gap-4">
                <Num s={s} k="session_lifetime" l="Cerrar por inactividad" min={5} max={1440} div={60} suf="minutos" h="Sin usar el sistema durante este tiempo, hay que volver a entrar. Recomendado: 30–60." />
                <Num s={s} k="seg_sesion_max_horas" l="Duración máxima de una sesión" min={0} max={72} suf="horas" h="Aunque se use sin parar, se pide entrar de nuevo. 0 = sin tope. Recomendado: 12 (un turno)." />
                <Num s={s} k="seg_sesiones_default" l="Dispositivos a la vez por usuario (por defecto)" min={0} max={10} suf="dispositivos" h="1 = una sola sesión: al entrar desde otro equipo se cierra la anterior. 0 = sin límite. El superadministrador nunca tiene límite; se ajusta por persona en su perfil › Seguridad." />
              </div>
            </Tarjeta>
            <Tarjeta id="cfgSegInt" icono="shield-ban" tinte="rose" titulo="Protección contra intentos" desc="Frena a quien prueba contraseñas">
              <div className="grid gap-4">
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
              <BotonEnlace className="mt-4 self-start" variante="ghost" icono="users-round" href="/configuracion/seguridad?s=permisos">Permisos por defecto de cada rol</BotonEnlace>
            </Tarjeta>
          </div>
          <div className="flex min-w-0 flex-col gap-4">
            <Tarjeta id="cfgSegPwd" icono="key-round" tinte="amber" titulo="Contraseñas" desc="Se aplican al crear, cambiar o restablecer cualquier contraseña">
              <div className="grid gap-4">
                <Num s={s} k="pwd_min_length" l="Longitud mínima" min={8} max={64} suf="caracteres" h="Mínimo 8. Recomendado: 10–12. Una frase de 15 caracteres o más no necesita mayúsculas, números ni símbolos." />
                <Num s={s} k="password_expiry_days" l="Pedir cambio cada" min={0} max={365} suf="días" h="0 = nunca (lo que recomiendan hoy las guías de seguridad, si hay 2 pasos activos)." />
              </div>
              {sw(s, 'pwd_require_uppercase', 'Mayúsculas y minúsculas', 'Al menos una de cada (A-z)')}
              {sw(s, 'pwd_require_numbers', 'Números', 'Al menos un dígito (0-9)')}
              {sw(s, 'pwd_require_special', 'Caracteres especiales', 'Al menos uno de: ! @ # $ % …')}
              {sw(s, 'seg_pwd_sin_datos', 'Sin datos personales', 'No puede contener el usuario, el nombre ni el correo. Siempre se rechazan las más comunes y las que ya se filtraron en internet.')}
              <PwdEjemplo s={s} />
            </Tarjeta>
            <Tarjeta id="cfgSeg2fa" icono="smartphone" tinte="violet" titulo="Verificación en dos pasos" desc="Código de una app del teléfono además de la contraseña">
              <GrupoOpciones etiqueta="Obligatoria para" columnas={2}>{DOSFA.map(([v, t, d]) => (
                <Opcion key={v} seleccionado={df === v} detalle={d} onClick={() => s.poner('seg_2fa_obligatorio', v)}>{t}</Opcion>))}</GrupoOpciones>
              <small className={AYUDA}>Cada persona tiene 7 días de aviso para activarla. Después, quien la necesite la configura al entrar, y a los demás se les pide solo al abrir un módulo delicado (Contabilidad, Tesorería, Compras, Nómina, Reportes, Certificación e-CF, Usuarios, Seguridad y Base de datos). Con «Nadie» no se pide en ninguna parte.</small>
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
  return <p className="m-0 mt-4 flex items-start gap-2 text-sm text-muted-foreground [&>svg]:mt-0.5 [&>svg]:flex-none [&>svg]:text-aviso-texto"><Icono n="key-square" /><span className="flex flex-wrap items-center gap-1">Una contraseña nueva pide hoy: {r.map((x) => <b key={x} className={FICHA}>{x}</b>)}</span></p>;
}
