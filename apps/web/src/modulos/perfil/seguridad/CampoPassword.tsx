import { useState } from 'react';
import { Icono } from '@/kit';
import { evaluar } from '@/modulos/login/Medidor';

/** Campo de contraseña con «mostrar» y, si se pasan los requisitos, el medidor con la lista (política de Seguridad). */
const ETIQUETAS = ['', 'Débil', 'Mejorable', 'Buena', 'Excelente'];

interface Props {
  etiqueta: string;
  valor: string;
  onCambiar: (v: string) => void;
  autoComplete: 'current-password' | 'new-password';
  requisitos?: Record<string, [string, number | boolean]>;
  ctx?: string[];
  error?: boolean;
}

export function CampoPassword({ etiqueta, valor, onCambiar, autoComplete, requisitos, ctx = [], error }: Props) {
  const [ver, setVer] = useState(false);
  const ev = requisitos ? evaluar(valor, requisitos, ctx) : null;
  return (
    <div className="ck-field">
      <span className="ck-label">{etiqueta}</span>
      <div className="eco-pf-pwd">
        <input
          type={ver ? 'text' : 'password'}
          className={`ck-input${error ? ' error-input' : ''}`}
          value={valor}
          maxLength={200}
          autoComplete={autoComplete}
          aria-label={etiqueta}
          onChange={(e) => onCambiar(e.target.value)}
        />
        <button type="button" className="eco-pf-pwd__ojo" aria-label={ver ? 'Ocultar' : 'Mostrar'} onClick={() => setVer(!ver)}>
          <Icono n={ver ? 'eye-off' : 'eye'} />
        </button>
      </div>
      {ev && requisitos && valor.length > 0 && (
        <div className="eco-pf-medidor" data-n={ev.n}>
          <div className="eco-pf-medidor__barra" title={ETIQUETAS[ev.n]}>
            <i /> <i /> <i /> <i />
          </div>
          <ul>
            {Object.entries(requisitos).map(([k, v]) => (
              <li key={k} className={ev.r[k] ? 'is-ok' : undefined}>
                <Icono n={ev.r[k] ? 'circle-check' : 'circle'} /> {v[0]}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export const passwordCumple = (pwd: string, req: Record<string, [string, number | boolean]>, ctx: string[]) => evaluar(pwd, req, ctx).ok;
