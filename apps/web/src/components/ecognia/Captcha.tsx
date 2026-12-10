import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Icono } from '@/kit';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { AVISO, CLASE, TXT_RC, TXT_TS, cargarScript, type Estado, type Tipo } from './captchaTextos';

/**
 * Verificación humana del login y de la reserva pública (lim-3) = login.js (Rondas 21, 21b y 31): un solo widget por formulario, en modo explícito.
 *   · reCAPTCHA v2: la casilla «No soy un robot» se marca a mano; vence a los 2 minutos.
 *   · Turnstile: se dibuja solo al abrir el formulario; si Cloudflare pide la casilla, se marca a mano; vale 2 minutos;
 *     si falla, aparece «Volver a verificar».
 * Tras cualquier intento fallido hay que verificar de nuevo (la marca ya se gastó en el servidor).
 */
export interface CaptchaApi {
  /** Token de la marca, o '' si todavía no está (y pinta el aviso que corresponde). */
  token: () => string;
  reiniciar: (estado?: Estado, texto?: string) => void;
}
interface Props {
  tipo: Tipo;
  sitekey: string;
  accion: 'login' | 'registro' | 'reserva';
  activo: boolean;
  boton: string;
  oscuro: boolean;
}

export const Captcha = forwardRef<CaptchaApi, Props>(function Captcha(
  { tipo, sitekey, accion, activo, boton, oscuro },
  ref,
) {
  const TS = tipo === 'turnstile';
  const caja = useRef<HTMLDivElement>(null);
  const envoltura = useRef<HTMLDivElement>(null);
  const widget = useRef<string | number | null>(null);
  const marcada = useRef(false);
  const tVence = useRef(0);
  const [listo, setListo] = useState(false);
  const [estado, setEstado] = useState<{ e: Estado; texto?: string; n: number }>({ e: 'pendiente', n: 0 });
  const [reintentar, setReintentar] = useState(false);
  const pintar = useCallback((e: Estado, texto?: string) => setEstado((s) => ({ e, texto, n: s.n + 1 })), []);

  useEffect(() => {
    void cargarScript(tipo).then(() => setListo(true));
    const t = window.setTimeout(() => !(TS ? window.turnstile : window.grecaptcha) && pintar('error'), 12000);
    return () => window.clearTimeout(t);
  }, [tipo, TS, pintar]);

  const quitar = useCallback(() => {
    window.clearTimeout(tVence.current);
    marcada.current = false;
    if (widget.current !== null && TS) {
      try {
        window.turnstile?.remove(widget.current as string);
      } catch {
        /* nada */
      }
    }
    widget.current = null;
    caja.current?.replaceChildren();
  }, [TS]);

  const montar = useCallback(
    (e?: Estado, texto?: string) => {
      if (!caja.current || !sitekey) return;
      if (TS && !window.turnstile) return pintar('cargando');
      if (!TS && !window.grecaptcha) return;
      quitar();
      const d = document.createElement('div');
      caja.current.appendChild(d);
      const ancho = caja.current.clientWidth;
      try {
        if (TS) {
          setReintentar(false);
          pintar(e ?? 'verificando', texto);
          widget.current = window.turnstile!.render(d, {
            sitekey,
            action: accion,
            theme: oscuro ? 'dark' : 'light',
            language: 'es',
            size: ancho > 0 && ancho < 300 ? 'compact' : 'flexible',
            retry: 'never',
            'refresh-expired': 'manual',
            'refresh-timeout': 'manual',
            callback: () => {
              marcada.current = true;
              pintar('ok');
              window.clearTimeout(tVence.current);
              tVence.current = window.setTimeout(() => reiniciar('vencida'), 120000);
            },
            'expired-callback': () => reiniciar('vencida'),
            'timeout-callback': () => reiniciar('fallo'),
            'error-callback': () => {
              reiniciar('fallo');
              return true;
            },
          });
        } else {
          widget.current = window.grecaptcha!.render(d, {
            sitekey,
            theme: oscuro ? 'dark' : 'light',
            size: ancho > 0 && ancho < 304 ? 'compact' : 'normal',
            callback: () => {
              marcada.current = true;
              pintar('ok');
            },
            'expired-callback': () => {
              marcada.current = false;
              pintar('vencida');
            },
            'error-callback': () => {
              marcada.current = false;
              pintar('error');
            },
          });
          if (e) pintar(e, texto);
        }
      } catch {
        if (TS) reiniciar('fallo');
        else pintar('error');
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sitekey, TS, accion, oscuro, quitar, pintar],
  );

  const reiniciar = useCallback(
    (e: Estado = 'repetir', texto?: string) => {
      if (TS) {
        quitar();
        if (e === 'fallo') {
          setReintentar(true);
          pintar(e, texto);
        } else if (!activo || e === 'pendiente') pintar('pendiente');
        else montar(e, texto);
        return;
      }
      marcada.current = false;
      try {
        if (widget.current !== null) window.grecaptcha?.reset(widget.current as number);
      } catch {
        /* nada */
      }
      pintar(e, texto);
    },
    [TS, activo, quitar, montar, pintar],
  );

  // Se dibuja al abrir el formulario (un solo widget a la vez) y al cambiar el tema si aún no está marcada
  useEffect(() => {
    if (!listo || !activo) return;
    if (widget.current === null || (!marcada.current && !TS)) montar();
  }, [listo, activo, oscuro, montar, TS]);
  useEffect(() => () => quitar(), [quitar]);
  // Al montar, Turnstile muestra «Preparando la verificación…» hasta dibujar su caja (la caja no la maneja React)
  useEffect(() => {
    if (!TS || !caja.current || caja.current.childElementCount) return;
    const s = document.createElement('span');
    s.className = 'inline-flex items-center gap-2.5 text-sm font-semibold text-muted-foreground';
    const g = document.createElement('span');
    g.className =
      'size-5 animate-spin rounded-full border-2 border-primary/25 border-t-primary motion-reduce:animate-none';
    g.setAttribute('aria-hidden', 'true');
    s.append(g, 'Preparando la verificación de Cloudflare…');
    caja.current.appendChild(s);
  }, [TS]);
  // Cada aviso nuevo vuelve a disparar el resaltado (void offsetWidth de login.js)
  useEffect(() => {
    const el = envoltura.current;
    if (!el) return;
    el.style.animation = 'none';
    void el.offsetWidth;
    el.style.animation = '';
  }, [estado.n]);

  useImperativeHandle(ref, () => ({
    token: () => {
      let t = '';
      try {
        if (widget.current !== null && marcada.current)
          t = TS
            ? window.turnstile!.getResponse(widget.current as string)
            : window.grecaptcha!.getResponse(widget.current as number);
      } catch {
        t = '';
      }
      if (!t)
        pintar(
          !(TS ? window.turnstile : window.grecaptcha)
            ? 'cargando'
            : TS && widget.current !== null
              ? 'espera'
              : 'falta',
        );
      return t;
    },
    reiniciar,
  }));

  const [ic, base] = (TS ? TXT_TS[estado.e] : TXT_RC[estado.e]) ?? TXT_RC.pendiente!;
  const tono = estado.e === 'pendiente' ? '' : (CLASE[estado.e] ?? estado.e);
  return (
    <div
      ref={envoltura}
      data-au-captcha
      data-estado={tono || undefined}
      className={cn(
        'relative flex flex-col items-center gap-1.5 rounded-2xl border border-border bg-muted transition-colors',
        TS ? 'p-2' : 'min-h-20 py-2',
        tono === 'ok' && 'border-ok/55 bg-ok/5',
        AVISO.includes(tono) && 'border-aviso/55',
        tono === 'error' && 'border-destructive/50',
        tono === 'verificando' && 'border-primary/40',
        tono === 'falta' && 'animable:animate-tiembla',
      )}
    >
      {TS && reintentar && (
        <Button
          type="button"
          variant="outline"
          data-au-ts
          onClick={() => montar()}
          className="h-16 w-full justify-start gap-3 rounded-lg px-3.5 text-left"
        >
          <Icono n="rotate-cw" className="size-4 text-primary dark:text-primary-claro" />
          <span className="min-w-0 flex-1 text-sm font-bold">Volver a verificar</span>
          <span className="flex flex-none items-center gap-1.5 text-2xs leading-tight font-semibold text-muted-foreground">
            <Icono n="shield-check" className="size-4 text-primary dark:text-primary-claro" />
            <span className="max-xs:hidden">
              Protegido por
              <br />
              Cloudflare
            </span>
          </span>
        </Button>
      )}
      <div
        ref={caja}
        hidden={TS && reintentar}
        className={cn(
          'flex w-full items-center justify-center [&>div]:flex [&>div]:w-full [&>div]:justify-center',
          TS ? 'min-h-16' : 'min-h-20',
        )}
      />
      <p
        aria-live="polite"
        className={cn(
          'm-0 flex items-center justify-center gap-1.5 px-3 text-left text-xs leading-snug font-semibold text-muted-foreground animable:animate-sube',
          tono === 'ok' && 'text-ok-texto',
          AVISO.includes(tono) && 'text-aviso-texto',
          tono === 'error' && 'text-destructive-texto',
          tono === 'verificando' && 'text-foreground',
        )}
      >
        {ic && <Icono n={ic} className="size-4 flex-none" />}
        <span>{estado.texto ?? base.replace('{b}', boton)}</span>
      </p>
    </div>
  );
});
