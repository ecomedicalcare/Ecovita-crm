import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Dialog as D } from 'radix-ui';
import { useTransicionCapa } from './capas';
import { Icono } from './Icono';
import { useProteccion } from './proteccion';

/**
 * Panel lateral = CK.Panel(id) del CRM. Mismo HTML (.ck-drawer-ov + aside.ck-drawer con head/body/foot):
 * se abre desde la derecha, Esc y el fondo lo cierran, bloquea el scroll de la página, pone el foco en
 * [data-autofocus] (o en el primer .ck-iconbtn) y lo devuelve al cerrar. Por dentro es Radix Dialog (ui-4 D1).
 * Como el Modal, protege lo escrito: `antesDeCerrar` o, sin él, pregunta solo si se escribió algo (CMP-003, 28-dic-2026).
 */
interface Props {
  abierto: boolean;
  onCerrar: () => void;
  /** Si devuelve false, no se cierra. Sin él, el kit pregunta solo si la persona escribió algo dentro. */
  antesDeCerrar?: () => boolean | Promise<boolean>;
  /** Paneles de solo mirar o filtrar: cerrar nunca pregunta. */
  sinAvisoCambios?: boolean;
  /** Línea pequeña de arriba (`ck-drawer__kicker`), con ícono opcional. */
  antetitulo?: ReactNode;
  iconoAntetitulo?: string;
  nombre: ReactNode;
  meta?: ReactNode;
  ancho?: boolean;
  /** Al lado de lo que se está mirando: sin velo y sin bloquear la página, para leer o desplazar lo de atrás (ronda 3 de la IA). */
  junto?: boolean;
  acento?: string;
  pie?: ReactNode;
  className?: string;
  children: ReactNode;
}

export function Panel({ abierto, onCerrar, antesDeCerrar, sinAvisoCambios, antetitulo, iconoAntetitulo, nombre, meta, ancho, junto, acento, pie, className = '', children }: Props) {
  const [montado, visible] = useTransicionCapa(abierto);
  const ref = useRef<HTMLElement>(null);
  const [caja, setCaja] = useState<HTMLElement | null>(null);
  const puedeCerrar = useProteccion(caja, abierto, antesDeCerrar, sinAvisoCambios);
  const cerrar = async () => {
    if (abierto && (await puedeCerrar())) onCerrar();
  };
  // BTN-003 (25-dic-2026): quién tenía el foco al abrir, para devolvérselo al cerrar (igual que en Modal)
  const previo = useRef<HTMLElement | null>(null);
  if (abierto && !previo.current && typeof document !== 'undefined') previo.current = document.activeElement as HTMLElement | null;
  // hon-4c2b (BTN-hon4c2-003): al montarse el aside todavía es «invisible» y el navegador no enfoca nada dentro; el foco
  // entra cuando ya está visible (si quien lo abrió no lo puso ya en otro control del panel). Con «reducir movimiento» el
  // botón tarda un cuadro más que el aside en verse: se reintenta unos cuadros (BTN-004).
  useEffect(() => {
    if (!visible) return;
    let intentos = 0;
    const enfocar = () => {
      const el = ref.current;
      if (!el || el.contains(document.activeElement)) return;
      (el.querySelector<HTMLElement>('[data-autofocus]') ?? el.querySelector<HTMLElement>('.ck-iconbtn'))?.focus({ preventScroll: true });
      if (!el.contains(document.activeElement) && ++intentos < 20) id = requestAnimationFrame(enfocar);
    };
    let id = requestAnimationFrame(enfocar);
    return () => cancelAnimationFrame(id);
  }, [visible]);

  if (!montado) return null;
  const estilo = acento ? ({ '--ck-acc': acento } as CSSProperties) : undefined;

  return (
    <D.Root open modal={!junto} onOpenChange={(o) => !o && void cerrar()}>
      <D.Portal>
        {!junto && <D.Overlay className={`ck-drawer-ov ${visible ? 'is-open' : ''}`} onClick={() => void cerrar()} />}
        <D.Content
          asChild
          // ACC-001/ACC-003: la línea de datos (meta) se anuncia con el nombre
          {...(meta ? {} : { 'aria-describedby': undefined })}
          aria-modal={!junto}
          onPointerDownOutside={(e) => e.preventDefault()}
          onInteractOutside={(e) => e.preventDefault()}
          onOpenAutoFocus={(e) => e.preventDefault()}
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            const p = previo.current, a = document.activeElement;
            previo.current = null;
            // Si el usuario ya pasó a otro control mientras se cerraba, se queda ahí
            if (a && a !== document.body && !ref.current?.contains(a)) return;
            if (p?.isConnected) p.focus({ preventScroll: true });
          }}
        >
          <aside ref={(n) => { ref.current = n; setCaja(n); }} className={`ck-drawer ${ancho ? 'ck-drawer--wide' : ''} ${visible ? 'is-open' : ''} ${className}`} style={estilo}>
            <div className="ck-drawer__head">
              <div className="min-w-0">
                {antetitulo && (
                  <div className="ck-drawer__kicker">
                    {iconoAntetitulo && <Icono n={iconoAntetitulo} />} {antetitulo}
                  </div>
                )}
                <D.Title asChild>
                  <div className="ck-drawer__name">{nombre}</div>
                </D.Title>
                {meta && (
                  <D.Description asChild>
                    <div className="ck-drawer__meta">{meta}</div>
                  </D.Description>
                )}
              </div>
              <button type="button" className="ck-iconbtn" aria-label="Cerrar" onClick={() => void cerrar()}>
                <Icono n="x" />
              </button>
            </div>
            <div className="ck-drawer__body">{children}</div>
            {pie && <div className="ck-drawer__foot">{pie}</div>}
          </aside>
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}
