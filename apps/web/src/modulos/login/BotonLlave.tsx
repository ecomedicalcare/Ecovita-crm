import { useState } from 'react';
import type { LoginResponse } from '@ecovita/shared';
import { Icono } from '@/kit';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { pedirEntrarLlave, pedirOpcionesLlave } from './api';
import type { TipoAviso } from './piezas';

/**
 * acc-1 · «Entrar con huella o Face ID»: entra con una llave de acceso (passkey) sin escribir el usuario. El equipo
 * muestra las llaves de Ecognia que tiene; la librería del navegador se carga solo al tocar el botón. Si el navegador
 * no admite llaves, el botón no aparece.
 */
interface Props {
  avisar: (t: TipoAviso, m: string) => void;
  limpiar: () => void;
  latir: (e: 'is-rapido' | 'is-error' | 'is-ok' | null, ms?: number) => void;
  entrar: (r: LoginResponse, ir: string) => void;
}

const admite = () => typeof window !== 'undefined' && typeof window.PublicKeyCredential === 'function';

export function BotonLlave({ avisar, limpiar, latir, entrar }: Props) {
  const [ocupado, setOcupado] = useState(false);
  if (!admite()) return null;

  const usar = async () => {
    if (ocupado) return;
    limpiar();
    setOcupado(true);
    try {
      const o = await pedirOpcionesLlave();
      if (!o.ok) throw new Error(o.error);
      const { startAuthentication } = await import('@simplewebauthn/browser');
      let respuesta;
      try {
        respuesta = await startAuthentication({ optionsJSON: o.opciones });
      } catch {
        avisar('warn', 'Se canceló. Puedes intentarlo de nuevo o entrar con tu contraseña.');
        return;
      }
      const r = await pedirEntrarLlave(o.reto, respuesta);
      if (!r.ok) throw new Error(r.error);
      latir('is-ok');
      entrar(r, r.ir);
    } catch (e) {
      latir('is-error', 900);
      avisar('err', e instanceof Error && e.message && !e.message.includes('fetch') ? e.message : 'No se pudo conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.');
    } finally {
      setOcupado(false);
    }
  };

  return (
    <Button type="button" variant="outline" className="h-12 rounded-lg text-sm font-bold text-foreground" data-llave disabled={ocupado} onClick={() => void usar()}>
      {ocupado ? <Spinner /> : <Icono n="fingerprint" className="size-4" />}
      {ocupado ? 'Esperando tu equipo…' : 'Entrar con huella o Face ID'}
    </Button>
  );
}
