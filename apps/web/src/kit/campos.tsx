import { useState, type CSSProperties, type InputHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { MENSAJES_VALIDACION, validarEmail, validarTelefono } from '@ecovita/shared';

/**
 * Campos con el comportamiento automático de validaciones.js del CRM:
 * - <Entrada type="email"> o name="email": al salir, «Formato de email inválido»; se limpia al corregir.
 * - <Entrada type="tel"> o name="telefono": igual con «Formato de teléfono inválido».
 * - <AreaTexto maxLength>: debajo, «N caracteres restantes» (en rojo cuando quedan menos de 50).
 * Mismo aspecto que el CRM: clase .error-input, borde y fondo rojos y el div .error-mensaje.
 * Regla: los módulos usan estos campos en lugar de <input>/<textarea> sueltos.
 */
const ESTILO_ERROR: CSSProperties = { color: '#dc3545', fontSize: '0.85rem', marginTop: 5, display: 'block' };
const CAMPO_CON_ERROR: CSSProperties = { borderColor: '#dc3545', backgroundColor: '#fff5f5' };

function validadorDe(type?: string, name?: string): [(v: string) => boolean, string] | null {
  if (type === 'email' || name === 'email') return [validarEmail, MENSAJES_VALIDACION.email];
  if (type === 'tel' || name === 'telefono') return [validarTelefono, MENSAJES_VALIDACION.telefono];
  return null;
}

interface PropsEntrada extends InputHTMLAttributes<HTMLInputElement> {
  /** Error que viene de fuera (p. ej. del servidor); se muestra igual que los automáticos. */
  error?: string | null;
}

export function Entrada({ error: errorExterno, onBlur, onChange, style, className = 'ck-input', ...resto }: PropsEntrada) {
  const [error, setError] = useState<string | null>(null);
  const regla = validadorDe(resto.type, resto.name);
  const mostrado = errorExterno ?? error;

  return (
    <>
      <input
        {...resto}
        className={`${className} ${mostrado ? 'error-input' : ''}`.trim()}
        style={mostrado ? { ...style, ...CAMPO_CON_ERROR } : style}
        onBlur={(e) => {
          if (regla) setError(regla[0](e.target.value) ? null : regla[1]);
          onBlur?.(e);
        }}
        onChange={(e) => {
          // Mientras está en error, se limpia en cuanto el valor es válido (como el «input» del CRM)
          if (regla && error && regla[0](e.target.value)) setError(null);
          onChange?.(e);
        }}
      />
      {mostrado && (
        <div className="error-mensaje" style={ESTILO_ERROR}>
          {mostrado}
        </div>
      )}
    </>
  );
}

export function AreaTexto({ maxLength, onChange, value, defaultValue, className = 'ck-textarea', ...resto }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const [largo, setLargo] = useState(String(value ?? defaultValue ?? '').length);
  const actual = value !== undefined ? String(value).length : largo;
  const restantes = maxLength ? maxLength - actual : null;

  return (
    <>
      <textarea
        {...resto}
        className={className}
        maxLength={maxLength}
        value={value}
        defaultValue={defaultValue}
        onChange={(e) => {
          setLargo(e.target.value.length);
          onChange?.(e);
        }}
      />
      {restantes != null && (
        <div className="contador-caracteres" style={{ textAlign: 'right', fontSize: '0.85rem', color: restantes < 50 ? '#dc3545' : '#6c757d', marginTop: 5 }}>
          {restantes} caracteres restantes
        </div>
      )}
    </>
  );
}
