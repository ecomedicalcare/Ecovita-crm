import { COOKIES_VERSION, TERMINOS_VERSION, type EstadoLegal } from '@ecovita/shared';
import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/auth/AuthContext';
import { Button } from '@/components/ui/button';
import { Icono } from '@/kit';
import { api } from '@/lib/api';

/**
 * «Privacidad y cookies» después de entrar (Carlos, 5-dic-2026; docs/auditoria/marco-referentes.md §5).
 * · Términos nuevos sin aceptar → ventana que bloquea hasta «Acepto» (o cerrar sesión).
 * · Aviso de cookies sin ver → mini ventana en la esquina, informativa, que se cierra con «Entendido».
 * Cada respuesta queda en seguridad.aceptaciones_legales y en la bitácora. Se vuelve a abrir desde el menú de la cuenta.
 */
// Solo se descarga cuando hay Términos nuevos por aceptar (fuera del JS inicial)
const AceptarTerminos = lazy(() => import('./AceptarTerminos').then((m) => ({ default: m.AceptarTerminos })));

export const abrirAvisoPrivacidad = () => window.dispatchEvent(new Event('eco:privacidad'));

const anotar = (documento: 'terminos' | 'cookies', version: string) =>
  api<EstadoLegal>('/api/marco/legal', { method: 'POST', body: JSON.stringify({ documento, version }) });

export function AvisoPrivacidad() {
  const { salir } = useAuth();
  const [estado, setEstado] = useState<EstadoLegal | null>(null);
  const [abierto, setAbierto] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let vivo = true;
    // Espera a que el marco termine de entrar para no competir con la primera pantalla
    const t = window.setTimeout(() => {
      api<EstadoLegal>('/api/marco/legal').then((e) => { if (vivo) { setEstado(e); setAbierto(!e.cookies.visto); } }).catch(() => undefined);
    }, 1200);
    const abrir = () => setAbierto(true);
    window.addEventListener('eco:privacidad', abrir);
    return () => { vivo = false; window.clearTimeout(t); window.removeEventListener('eco:privacidad', abrir); };
  }, []);

  const entendido = useCallback(async () => {
    setAbierto(false);
    if (estado && !estado.cookies.visto) setEstado(await anotar('cookies', COOKIES_VERSION).catch(() => estado));
  }, [estado]);

  const aceptar = useCallback(async () => {
    setError('');
    try {
      let e = await anotar('terminos', TERMINOS_VERSION);
      if (!e.cookies.visto) e = await anotar('cookies', COOKIES_VERSION);
      setEstado(e);
      setAbierto(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar. Inténtalo de nuevo.');
    }
  }, []);

  if (estado && !estado.terminos.aceptado) return <Suspense fallback={null}><AceptarTerminos error={error} onAceptar={aceptar} onSalir={() => void salir()} /></Suspense>;
  if (!abierto) return null;
  return (
    <section
      role="dialog"
      aria-labelledby="aviso-cookies-titulo"
      className="fixed right-4 bottom-4 left-4 max-md:bottom-22 z-1100 grid gap-3 rounded-2xl border border-border bg-popover p-4 text-popover-foreground shadow-lg animate-in fade-in-0 slide-in-from-bottom-2 duration-200 motion-reduce:animate-none in-data-[motion=off]:animate-none sm:left-auto sm:w-96 print:hidden"
    >
      <h2 id="aviso-cookies-titulo" className="m-0 flex items-center gap-2 text-sm font-semibold">
        <Icono n="cookie" />
        Privacidad y cookies
      </h2>
      <p className="m-0 text-sm leading-relaxed text-muted-foreground">
        Ecognia solo usa cookies necesarias: mantener tu sesión, recordar este equipo si lo marcas como de confianza y
        proteger tus archivos. Tus preferencias de apariencia se guardan en este equipo. No usamos cookies de publicidad
        ni de seguimiento.
      </p>
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button asChild variant="ghost" size="sm">
          <a href="/privacidad#cookies" target="_blank" rel="noopener">Ver la política</a>
        </Button>
        <Button size="sm" onClick={() => void entendido()} autoFocus>Entendido</Button>
      </div>
    </section>
  );
}
