import { useId, useState } from 'react';
import { Input } from '@/components/ui/input';
import { BotonIcono, Icono } from '@/kit';
import { cn } from '@/lib/utils';
import { evaluar } from '@/modulos/login/Medidor';

/** Campo de contraseña con «mostrar» y, si se pasan los requisitos, el medidor con la lista (política de Seguridad). */
const ETIQUETAS = ['', 'Débil', 'Mejorable', 'Buena', 'Excelente'];
/** Color de los tramos llenos según la fuerza (1 débil … 4 excelente). */
const FUERZA = ['', 'bg-destructive', 'bg-aviso', 'bg-info', 'bg-ok'];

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
  const id = useId();
  return (
    <div className="grid min-w-0 gap-2">
      <label htmlFor={id} className="text-xs font-bold tracking-wide text-foreground">{etiqueta}</label>
      <div className="relative">
        <Input
          id={id}
          type={ver ? 'text' : 'password'}
          className="pr-12"
          aria-invalid={error || undefined}
          value={valor}
          maxLength={200}
          autoComplete={autoComplete}
          onChange={(e) => onCambiar(e.target.value)}
        />
        <span className="absolute top-1/2 right-1 -translate-y-1/2">
          <BotonIcono icono={ver ? 'eye-off' : 'eye'} etiqueta={ver ? 'Ocultar la contraseña' : 'Mostrar la contraseña'} onClick={() => setVer(!ver)} className="border-0 bg-transparent shadow-none" />
        </span>
      </div>
      {ev && requisitos && valor.length > 0 && (
        <div>
          <div className="grid grid-cols-4 gap-1" title={ETIQUETAS[ev.n]} role="img" aria-label={`Fuerza: ${ETIQUETAS[ev.n]}`}>
            {[1, 2, 3, 4].map((k) => <i key={k} className={cn('h-1.5 rounded-sm transition-colors', k <= ev.n ? FUERZA[ev.n] : 'bg-muted')} />)}
          </div>
          <ul className="mt-2 mb-0 grid list-none gap-1 p-0 text-xs text-muted-foreground">
            {Object.entries(requisitos).map(([k, v]) => (
              <li key={k} className={cn('flex items-center gap-1.5 [&_svg]:size-3.5', ev.r[k] && 'text-ok-texto')}>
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
