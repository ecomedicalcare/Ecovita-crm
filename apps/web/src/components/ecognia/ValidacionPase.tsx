import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { PaseValidacion } from '@ecovita/shared';
import { Icono } from '@/kit/Icono';
import { Button } from '@/components/ui/button';
import { FieldError } from '@/components/ui/field';
import { Fecha } from './CamposTiempo';
import { SeccionValidacion } from './ValidacionPartes';
import { api, ErrorApi } from '@/lib/api';

/**
 * «¿Es usted el paciente?» (qr-1, Q3 de Carlos, 18-dic-2026): la validación pública no entrega el documento a quien
 * escanea el QR; el paciente confirma su fecha de nacimiento y recibe un pase de 30 minutos para ver y descargar. Lo
 * El pase vive solo en la memoria de la pestaña.
 * qr-2b (V6): si la visita del documento ya tiene ticket de acceso, en lugar del formulario se avisa que se descarga en
 * el portal; el portal abre esta misma página con el pase en el fragmento (#pase=…), que no llega al servidor.
 */
/** El pase del enlace del portal (#pase=…), o '' si no vino; el fragmento se borra de la barra para no dejarlo a la vista. */
export function usePase() {
  const [pase, setPase] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get('pase') ?? '');
  useEffect(() => {
    if (window.location.hash.includes('pase='))
      window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
  }, []);
  return [pase, setPase] as const;
}

/**
 * Mensaje para cuando el PDF no se pudo preparar. Si el pase venció (403 «pase»), lo borra para que vuelva
 * «¿Es usted el paciente?» y el paciente confirme de nuevo sin recargar la página.
 */
export function falloPdf(e: unknown, borrarPase: (p: string) => void) {
  if (e instanceof ErrorApi && e.codigo === 'pase') {
    borrarPase('');
    return 'El acceso venció. Confirme de nuevo su fecha de nacimiento.';
  }
  return e instanceof Error && e.message ? e.message : 'No se pudo preparar el documento. Inténtelo de nuevo.';
}

export function PaseDescarga({
  codigo,
  que = 'el documento',
  onPase,
}: {
  /** Código de /validar/:codigo (IN-…, CE-…, PA-…). */
  codigo: string;
  que?: string;
  onPase: (pase: string) => void;
}) {
  const [f, setF] = useState(''),
    [ocupado, setOcupado] = useState(false),
    [error, setError] = useState(''),
    [pausa, setPausa] = useState(false),
    [portal, setPortal] = useState(false);
  useEffect(() => {
    let vivo = true;
    api<{ portal: boolean }>(`/api/publico/pase?codigo=${encodeURIComponent(codigo)}`)
      .then((r) => vivo && setPortal(r.portal))
      .catch(() => undefined);
    return () => {
      vivo = false;
    };
  }, [codigo]);
  const confirmar = async () => {
    if (!f) {
      setError('Elija su fecha de nacimiento.');
      return;
    }
    setOcupado(true);
    setError('');
    try {
      const r = await api<PaseValidacion>('/api/publico/pase', {
        method: 'POST',
        body: JSON.stringify({ codigo, nacimiento: f }),
      });
      onPase(r.pase);
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : 'No se pudo confirmar. Inténtelo de nuevo.');
      // 429: se pausa el botón 10 minutos, lo mismo que espera el servidor (BTN-008)
      if (e instanceof ErrorApi && e.status === 429) {
        setPausa(true);
        setTimeout(() => setPausa(false), 600_000);
      }
    } finally {
      setOcupado(false);
    }
  };
  if (portal)
    return (
      <SeccionValidacion icono="qr-code" titulo="¿Es usted el paciente?">
        <div className="grid gap-4">
          <p className="m-0 text-sm text-muted-foreground">
            Descargue {que} en el portal del paciente con el número de visita y la clave de su ticket de acceso.
          </p>
          <Button asChild variant="outline" className="h-12 justify-self-start max-sm:w-full">
            <Link to="/portal">
              <Icono n="log-in" /> Ir al portal del paciente
            </Link>
          </Button>
        </div>
      </SeccionValidacion>
    );
  return (
    <SeccionValidacion icono="user-check" titulo="¿Es usted el paciente?">
      <div className="grid gap-4">
        <p className="m-0 text-sm text-muted-foreground">Confirme su fecha de nacimiento para ver y descargar {que}.</p>
        <form
          className="grid gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void confirmar();
          }}
        >
          {/* Campo y botón del mismo alto, alineados abajo; el error va debajo de la fila (guardian ESP-1) */}
          <div className="flex flex-wrap items-end gap-2">
            <Fecha
              className="min-w-48 flex-1"
              etiqueta="Fecha de nacimiento"
              nacimiento
              valor={f}
              onCambiar={(v) => {
                setF(v);
                setError('');
              }}
            />
            <Button type="submit" className="max-sm:w-full" disabled={ocupado || pausa}>
              <Icono n="lock-open" /> {ocupado ? 'Confirmando…' : 'Confirmar'}
            </Button>
          </div>
          {error && <FieldError>{error}</FieldError>}
        </form>
      </div>
    </SeccionValidacion>
  );
}
