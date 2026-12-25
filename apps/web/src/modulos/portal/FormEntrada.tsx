import { useState } from 'react';
import type { SesionPortal } from '@ecovita/shared';
import { Icono } from '@/kit/Icono';
import { Button } from '@/components/ui/button';
import { FieldError } from '@/components/ui/field';
import { Campo } from '@/components/ecognia/Campos';
import { Fecha } from '@/components/ecognia/CamposTiempo';
import { SeccionValidacion, TarjetaValidacion } from '@/components/ecognia/ValidacionPartes';
import { ErrorApi } from '@/lib/api';
import { entrar } from './api';

/**
 * Entrada al portal (V3): número de visita y clave (vienen llenos desde el QR) y la fecha de nacimiento, que el paciente
 * siempre escribe. 5 intentos cada 10 minutos; al pasarse, el botón espera lo mismo que el servidor.
 */
export function FormEntrada({ numero: n0, clave: k0, onEntrar }: { numero: string; clave: string; onEntrar: (s: SesionPortal) => void }) {
  const [numero, setNumero] = useState(n0), [clave, setClave] = useState(k0), [nac, setNac] = useState('');
  const [error, setError] = useState(''), [falta, setFalta] = useState(''), [ocupado, setOcupado] = useState(false), [pausa, setPausa] = useState(false);
  const enviar = async () => {
    // BTN-3: el campo vacío se marca solo (eso no revela nada); el error del servidor sigue sin decir qué dato falló
    const vacio = !numero.trim() ? 'numero' : !clave.trim() ? 'clave' : !nac ? 'nac' : '';
    setFalta(vacio);
    setError('');
    if (vacio) return;
    setOcupado(true);
    try {
      onEntrar(await entrar({ numero: numero.trim(), clave: clave.trim(), nacimiento: nac }));
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : 'No se pudo entrar. Revise su conexión e inténtelo de nuevo.');
      if (e instanceof ErrorApi && e.status === 429) {
        setPausa(true);
        setTimeout(() => setPausa(false), 600_000);
      }
    } finally {
      setOcupado(false);
    }
  };
  return (
    <TarjetaValidacion>
      <SeccionValidacion icono="ticket" titulo="Entrar con su ticket de acceso">
        <form className="grid gap-4 pb-2 sm:pb-4" onSubmit={(e) => { e.preventDefault(); void enviar(); }}>
          <p className="m-0 text-sm text-muted-foreground">
            Escriba los datos de su ticket y confirme su fecha de nacimiento para ver y descargar sus documentos.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo etiqueta="Número de visita" error={falta === 'numero' ? 'Escriba el número de visita del ticket.' : undefined} autoFocus={falta === 'numero'}
              value={numero} onChange={(e) => { setNumero(e.target.value); setError(''); setFalta(''); }} placeholder="V-2026-000123"
              autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={20} claseEntrada="font-mono tracking-wide uppercase" />
            <Campo etiqueta="Clave de acceso" error={falta === 'clave' ? 'Escriba la clave de su ticket.' : undefined} autoFocus={falta === 'clave'}
              value={clave} onChange={(e) => { setClave(e.target.value); setError(''); setFalta(''); }} placeholder="ABCD-2345"
              autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={12} claseEntrada="font-mono tracking-widest uppercase" />
          </div>
          <Fecha etiqueta="Fecha de nacimiento" placeholder="Elija la fecha" nacimiento valor={nac} error={falta === 'nac' ? 'Elija su fecha de nacimiento.' : undefined}
            onCambiar={(v) => { setNac(v); setError(''); setFalta(''); }} />
          {error && <FieldError>{error}</FieldError>}
          <Button type="submit" size="lg" className="h-12 w-full" disabled={ocupado || pausa}>
            <Icono n="log-in" /> {ocupado ? 'Entrando…' : 'Entrar'}
          </Button>
        </form>
      </SeccionValidacion>
    </TarjetaValidacion>
  );
}
