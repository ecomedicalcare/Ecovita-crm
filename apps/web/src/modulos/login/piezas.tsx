import { forwardRef, useCallback, useRef, useState, type InputHTMLAttributes, type ReactNode } from 'react';
import { Icono, IconoLucide } from '@/kit';

/**
 * Piezas de las pantallas de acceso con el HTML de login.php / login.js: campo flotante (.au-field) con ícono,
 * mostrar/ocultar contraseña (.au-eye), aviso (.au-alert, tiembla si es error), botón (.au-btn) con texto que sube,
 * barra, barrido verde con palomita y rojo breve, y el electrocardiograma (.au-ecg) que se acelera, tiembla o se pone verde.
 */
export const calma = () => {
  try {
    return matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
};

interface PropsCampo extends InputHTMLAttributes<HTMLInputElement> {
  id: string;
  icono: string;
  etiqueta: string;
  ojo?: boolean;
  error?: boolean;
  ok?: boolean;
  clase?: string;
}

export const Campo = forwardRef<HTMLInputElement, PropsCampo>(function Campo({ id, icono, etiqueta, ojo, error, ok, clase = '', type, ...input }, ref) {
  const [ver, setVer] = useState(false);
  const interno = useRef<HTMLInputElement | null>(null);
  return (
    <div className={`au-field${clase ? ` ${clase}` : ''}${error ? ' is-err' : ''}${ok ? ' is-ok' : ''}`}>
      <span className="au-field__ico">
        <Icono n={icono} />
      </span>
      <input
        {...input}
        id={id}
        type={ojo && ver ? 'text' : type}
        placeholder=" "
        ref={(el) => {
          interno.current = el;
          if (typeof ref === 'function') ref(el);
          else if (ref) ref.current = el;
        }}
      />
      <label htmlFor={id}>{etiqueta}</label>
      {ojo && (
        <button
          type="button"
          className="au-eye"
          aria-label={ver ? 'Ocultar contraseña' : 'Mostrar contraseña'}
          onClick={() => {
            setVer((v) => !v);
            interno.current?.focus({ preventScroll: true });
          }}
        >
          <Icono n={ver ? 'eye-off' : 'eye'} />
        </button>
      )}
    </div>
  );
});

export type TipoAviso = 'ok' | 'warn' | 'err';
export interface Aviso {
  tipo: TipoAviso;
  msg: string;
  n: number;
  /** Los errores avisados por la pantalla tiemblan; los que llegan con la página (por la URL), no. */
  sacude?: boolean;
}
/** Aviso de la tarjeta (window.AU.avisar / limpiarAviso). */
export function useAviso(inicial: Aviso | null = null) {
  const [aviso, setAviso] = useState<Aviso | null>(inicial);
  const avisar = useCallback((tipo: TipoAviso, msg: string) => setAviso((a) => ({ tipo, msg, n: (a?.n ?? 0) + 1, sacude: tipo === 'err' })), []);
  const limpiar = useCallback(() => setAviso(null), []);
  return { aviso, avisar, limpiar };
}
export function AvisoAcceso({ aviso }: { aviso: Aviso | null }) {
  return (
    <div
      key={aviso?.sacude ? aviso.n : 'a'}
      className={`au-alert${aviso ? ` au-alert--${aviso.tipo}` : ''}${aviso?.sacude ? ' is-sacude' : ''}`}
      id="auAlert"
      role="alert"
      aria-live="assertive"
      hidden={!aviso}
    >
      {aviso && (
        <>
          <Icono n={aviso.tipo === 'ok' ? 'circle-check' : aviso.tipo === 'warn' ? 'triangle-alert' : 'circle-alert'} />
          <span>{aviso.msg}</span>
        </>
      )}
    </div>
  );
}

export type EstadoBoton = 'is-loading' | 'is-ok' | 'is-err' | null;
/** Estado del botón (btnEstado / btnMomento de login.js). */
export function useBoton(base: string) {
  const [estado, setEstado] = useState<{ e: EstadoBoton; texto: string; n: number }>({ e: null, texto: base, n: 0 });
  const t = useRef(0);
  const poner = useCallback(
    (e: EstadoBoton, texto?: string) => {
      window.clearTimeout(t.current);
      setEstado((s) => ({ e, texto: texto ?? base, n: s.n + 1 }));
    },
    [base],
  );
  const momento = useCallback(
    (e: EstadoBoton, texto: string, ms: number) => {
      poner(e, texto);
      t.current = window.setTimeout(() => setEstado((s) => (s.e === 'is-loading' || s.e === 'is-ok' ? s : { e: null, texto: base, n: s.n + 1 })), ms);
    },
    [poner, base],
  );
  return { estado, poner, momento };
}
export function BotonAcceso({ estado, icono, id, conSpan = true, clase = '' }: { estado: { e: EstadoBoton; texto: string; n: number }; icono: string; id?: string; conSpan?: boolean; clase?: string }) {
  const ic = estado.e === 'is-ok' && conSpan ? 'check' : icono;
  return (
    <button type="submit" className={`au-btn${clase ? ` ${clase}` : ''}${estado.e ? ` ${estado.e}` : ''}`} id={id}>
      <span key={estado.n} className={`au-btn__txt${estado.n ? ' is-sube' : ''}`}>
        {estado.texto}
      </span>
      {conSpan ? (
        <span className="au-btn__ico">
          <Icono n={ic} />
        </span>
      ) : (
        <IconoLucide n={icono} className="crm-ico au-btn__ico" />
      )}
      <span className="au-btn__beat" aria-hidden="true" />
    </button>
  );
}

/** Electrocardiograma: latir('is-rapido', 1600) al escribir, 'is-error' con un error, 'is-ok' al entrar. */
export function useEcg() {
  const ref = useRef<HTMLDivElement>(null);
  const t = useRef(0);
  const latir = useCallback((estado: 'is-rapido' | 'is-error' | 'is-ok' | null, ms?: number) => {
    const ecg = ref.current;
    if (!ecg) return;
    ecg.classList.remove('is-rapido', 'is-error', 'is-ok');
    void ecg.getBoundingClientRect();
    if (estado) ecg.classList.add(estado);
    window.clearTimeout(t.current);
    if (estado && ms) t.current = window.setTimeout(() => ecg.classList.remove(estado), ms);
  }, []);
  return { ref, latir };
}

export const Trampa = ({ children }: { children: ReactNode }) => (
  <div className="au-trampa" aria-hidden="true">
    {children}
  </div>
);
