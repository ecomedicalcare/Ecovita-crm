import { useSyncExternalStore } from 'react';
import { toast as sonner } from 'sonner';
import { Toaster } from '@/components/ui/sonner';
import { Icono } from './Icono';

/**
 * Avisos = CK.toast(tipo, msg, {accion, ms}) y CK.confirmar({...}) del CRM.
 * Uso: toast('ok', 'Guardado') desde cualquier parte; <Avisos /> va una sola vez en la app.
 * Por dentro es Sonner (ui-4 D4, Carlos 11-dic-2026): apilados, el más nuevo adelante y los anteriores asomando; al pasar
 * el puntero, al tocar o con el foco se abren en columna y no se cierran mientras tanto. «Deshacer» va como acción.
 */
export type TipoAviso = 'ok' | 'error' | 'info' | 'live' | 'warn';

export function toast(
  tipo: TipoAviso,
  msg: string,
  opt: { accion?: { txt: string; fn: () => void }; ms?: number } = {},
) {
  const o = {
    duration: opt.ms ?? (tipo === 'error' ? 7000 : 4200),
    action: opt.accion && { label: opt.accion.txt, onClick: opt.accion.fn },
    // CMP-007 (28-dic-2026): el mismo aviso no se apila (4 clics = 1 aviso, que se renueva). Con «Deshacer» u otra
    // acción sí va aparte: cada uno deshace una cosa distinta.
    id: opt.accion ? undefined : `${tipo}:${msg}`,
  };
  // Sin red ya lo dice la barra «Sin conexión»: el mismo aviso en un toast sobraba (EST-003)
  if (tipo === 'error' && typeof navigator !== 'undefined' && !navigator.onLine && msg.startsWith('No hay conexión')) return;
  if (tipo === 'ok') return void sonner.success(msg, o);
  // Error: role=alert para que el lector lo anuncie de inmediato (Sonner solo tiene una región «polite»)
  if (tipo === 'error') return void sonner.error(<span role="alert">{msg}</span>, o);
  if (tipo === 'warn') return void sonner.warning(msg, o);
  if (tipo === 'info') return void sonner.info(msg, o);
  sonner(msg, { ...o, icon: <Icono n="radio" className="size-4 text-primary dark:text-primary-claro" /> });
}

/** Ícono y color de cada tipo: el color va en el ícono, la letra queda neutra (R7). */
const ICONOS = {
  success: <Icono n="circle-check" className="size-4 text-ok-texto" />,
  error: <Icono n="circle-x" className="size-4 text-destructive-texto" />,
  warning: <Icono n="triangle-alert" className="size-4 text-aviso-texto" />,
  info: <Icono n="info" className="size-4 text-info-texto" />,
};

// Sonner pasa a su vista de celular por debajo de 600 px
const MOVIL = '(max-width: 600px)';
const suscribir = (avisar: () => void) => {
  const mq = window.matchMedia(MOVIL), obs = new MutationObserver(avisar);
  obs.observe(document.body, { childList: true }); // el Modal del kit entra como portal en <body>
  mq.addEventListener('change', avisar);
  return () => { obs.disconnect(); mq.removeEventListener('change', avisar); };
};
const modalEnCelular = () => window.matchMedia(MOVIL).matches && !!document.querySelector('.ck-modal-ov');

/** Contenedor de avisos. Montar una vez, dentro de la app. */
export function Avisos() {
  // EST-004: con un modal abierto en el celular, arriba tapaban su ✕ y su título; bajan, por encima de su pie (80 px)
  const abajo = useSyncExternalStore(suscribir, modalEnCelular, () => false);
  return (
    <Toaster
      // Arriba al centro, bajo el encabezado (Carlos, 12-dic-2026): abajo tapaban la barra del celular y la esquina de
      // abajo a la derecha queda para el asistente de IA. Así los ponen Salesforce y HubSpot.
      position={abajo ? 'bottom-center' : 'top-center'}
      offset={{ top: 80 }}
      mobileOffset={abajo ? { bottom: 88 } : { top: 72 }}
      gap={16}
      closeButton
      icons={ICONOS}
      containerAriaLabel="Avisos"
      // Sin «dir», Sonner lo averigua con getComputedStyle en cada render: con el cambio a claro u oscuro eso obligaba a
      // recalcular los estilos de toda la página otra vez (28-dic-2026). El CRM es siempre de izquierda a derecha.
      dir="ltr"
      toastOptions={{
        closeButtonAriaLabel: 'Cerrar aviso',
        classNames: {
          // pointer-events-auto: dentro de un Modal (Radix deja el body sin puntero) el aviso se sigue pudiendo tocar
          // Con «!»: el CSS de Sonner va sin capa y les ganaría a las utilidades
          toast: 'pointer-events-auto gap-2! p-4! text-sm! font-semibold shadow-elev-2! print:hidden',
          icon: 'm-0!',
          // Acción y cerrar con área táctil de 48 px (reglas-espaciado)
          actionButton:
            'rounded-full! bg-primary/15! px-4! font-bold! text-foreground! hover:bg-primary/25! pointer-coarse:min-h-12',
          closeButton: 'pointer-coarse:after:absolute pointer-coarse:after:-inset-3.5',
        },
      }}
    />
  );
}

/** Ventana de confirmación del kit (antes SweetAlert2): misma firma, ver kit/confirmar. */
export { confirmar } from './confirmar/abrir';
export type { OpcionesConfirmar, ResultadoConfirmar } from './confirmar/tipos';
