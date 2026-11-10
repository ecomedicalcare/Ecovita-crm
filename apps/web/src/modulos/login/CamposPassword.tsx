import type { Requisitos } from './api';
import { Medidor, evaluar } from './Medidor';
import { Campo } from './piezas';

/**
 * «Contraseña nueva + medidor + repetir» = au_campos_password() de includes/auth_layout.php. `ctx` son los datos
 * personales para la regla «sin datos» (usuario, correo, nombre).
 */
interface Props {
  req: Requisitos;
  ctx: string[];
  valor: string;
  valor2: string;
  setValor: (v: string) => void;
  setValor2: (v: string) => void;
  error?: 'password' | 'password2' | null;
  etiqueta?: string;
  alEscribir?: () => void;
}

export const passwordValida = (pwd: string, req: Requisitos, ctx: string[]) => evaluar(pwd, req, ctx).ok;

export function CamposPassword({ req, ctx, valor, valor2, setValor, setValor2, error, etiqueta = 'Contraseña nueva', alEscribir }: Props) {
  const ok = passwordValida(valor, req, ctx);
  const igualOk = valor2.length > 0 && valor2 === valor;
  const igualMal = valor2.length > 0 && !igualOk && valor2.length >= valor.length;
  return (
    <>
      <Campo
        id="auNueva" icono="key-round" etiqueta={etiqueta} type="password" name="password" autoComplete="new-password" maxLength={72} required ojo
        value={valor} error={error === 'password'} ok={ok && valor.length > 0}
        onChange={(e) => { setValor(e.target.value); alEscribir?.(); }}
      />
      <Medidor id="auMedidor" pwd={valor} req={req} ctx={ctx} />
      <Campo
        id="auNueva2" icono="shield-check" etiqueta="Repite la contraseña" type="password" name="password2" autoComplete="new-password" maxLength={72} required
        value={valor2} error={error === 'password2' || igualMal} ok={igualOk}
        onChange={(e) => { setValor2(e.target.value); alEscribir?.(); }}
      />
    </>
  );
}

/** Validación previa del bloque (validar() de login.js): devuelve el campo malo y su mensaje, o null. */
export function revisarPassword(valor: string, valor2: string, req: Requisitos, ctx: string[]): ['password' | 'password2', string] | null {
  if (!valor.trim() || !passwordValida(valor, req, ctx)) return ['password', 'La contraseña todavía no cumple todos los requisitos.'];
  if (!valor2.trim() || valor2 !== valor) return ['password2', 'Las contraseñas no coinciden.'];
  return null;
}
