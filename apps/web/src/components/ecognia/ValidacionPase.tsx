import { useState } from 'react';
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
 * reemplaza la clave del Portal del paciente en qr-2. El pase vive solo en la memoria de la pestaña.
 */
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
    [pausa, setPausa] = useState(false);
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
