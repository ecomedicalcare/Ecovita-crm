import { useEffect, useMemo, useRef, useState } from 'react';
import qrcode from 'qrcode-generator';
import { Input } from '@/components/ui/input';
import { Boton, Icono, toast } from '@/kit';
import { cn } from '@/lib/utils';
import { AYUDA, PIE } from '../piezas';
import { ErrorApi } from '@/lib/api';
import { confirmar2fa, iniciar2fa } from '../api';
import type { useAccion } from '../useAccion';
import { Codigos } from './Codigos';

/**
 * Activar la verificación en dos pasos, reestructurado como asistente de 3 pasos (iniciar_2fa + confirmar_2fa):
 *   1 · escanear el QR (se dibuja en el navegador; el secreto no sale del sistema) o escribir la clave a mano;
 *   2 · escribir el código de 6 dígitos;
 *   3 · guardar los códigos de respaldo (se muestran una sola vez).
 */
type Paso = 1 | 2 | 3;

export function Asistente2fa({ usuario, accion, onCancelar, onListo }: { usuario: string; accion: ReturnType<typeof useAccion>; onCancelar: () => void; onListo: () => void }) {
  const [paso, setPaso] = useState<Paso>(1);
  const [ini, setIni] = useState<{ secreto: string; uri: string; token: string } | null>(null);
  const [codigo, setCodigo] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [codigos, setCodigos] = useState<string[]>([]);
  const campo = useRef<HTMLInputElement>(null);

  useEffect(() => {
    iniciar2fa()
      .then((r) => (r.success ? setIni(r) : (toast('error', r.error), onCancelar())))
      .catch((e: unknown) => {
        toast('error', e instanceof ErrorApi ? e.message : 'No se pudo conectar con el servidor.');
        onCancelar();
      });
  }, [onCancelar]);
  useEffect(() => {
    if (paso === 2) window.setTimeout(() => campo.current?.focus(), 60);
  }, [paso]);

  const svg = useMemo(() => {
    if (!ini) return '';
    const qr = qrcode(0, 'M');
    qr.addData(ini.uri);
    qr.make();
    return qr.createSvgTag({ cellSize: 5, margin: 3, scalable: true });
  }, [ini]);

  const confirmar = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!ini || codigo.length !== 6 || ocupado) return;
    setOcupado(true);
    const r = await accion(() => confirmar2fa(ini.token, codigo), true);
    setOcupado(false);
    if (r?.codigos) {
      toast('ok', r.mensaje);
      setCodigos(r.codigos);
      setPaso(3);
    } else setCodigo('');
  };

  return (
    <div className="grid gap-4">
      <ol className="m-0 flex list-none flex-wrap gap-2 p-0" aria-label="Pasos">
        {['Escanear', 'Confirmar', 'Guardar códigos'].map((t, i) => {
          const actual = paso === i + 1, hecho = paso > i + 1;
          return (
            <li key={t} aria-current={actual ? 'step' : undefined} className={cn('inline-flex items-center gap-2 rounded-full border py-1 pr-3 pl-1 text-xs font-bold',
              actual ? 'border-primary/45 text-foreground' : 'border-border text-muted-foreground')}>
              <span className={cn('grid size-5.5 place-items-center rounded-full text-2xs [&_svg]:size-3', hecho ? 'bg-ok text-white' : actual ? 'bg-primary text-primary-foreground' : 'bg-muted')}>
                {hecho ? <Icono n="check" /> : i + 1}</span> {t}
            </li>
          );
        })}
      </ol>

      {paso === 1 && (
        <div className="grid gap-4">
          <p className={AYUDA}>Abre Google Authenticator, Microsoft Authenticator o Authy y escanea este código.</p>
          <div className={cn('mx-auto aspect-square w-50 max-w-full rounded-2xl border border-border bg-white p-2 [&_svg]:block [&_svg]:size-full', !ini && 'animable:animate-pulse')}
            role="img" aria-label="Código QR para tu app autenticadora" dangerouslySetInnerHTML={{ __html: svg }} aria-busy={!ini} />
          {ini && (
            <details className="group">
              <summary className="inline-flex min-h-12 cursor-pointer list-none items-center gap-1.5 text-sm font-bold text-primary dark:text-primary-claro [&::-webkit-details-marker]:hidden [&_svg]:size-4">
                <Icono n="keyboard" /> No puedo escanear
              </summary>
              <p className={AYUDA}>Escribe esta clave en la app (tipo «basada en tiempo»):</p>
              <code className="mt-2 block rounded-md bg-muted p-2 font-mono text-sm font-semibold tracking-wider wrap-anywhere">{ini.secreto.replace(/(.{4})/g, '$1 ').trim()}</code>
            </details>
          )}
          <div className={PIE}>
            <Boton onClick={onCancelar}>Cancelar</Boton>
            <Boton variante="primary" icono="arrow-right" disabled={!ini} onClick={() => setPaso(2)}>
              Ya lo escaneé
            </Boton>
          </div>
        </div>
      )}

      {paso === 2 && (
        <form className="grid gap-4" onSubmit={confirmar}>
          <p className={AYUDA}>Escribe el código de 6 dígitos que muestra la app.</p>
          <Input
            ref={campo}
            className="mx-auto h-14 w-full max-w-56 pl-6 text-center font-mono text-2xl font-bold tracking-otp"
            placeholder="000000"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            aria-label="Código de 6 dígitos"
            value={codigo}
            onChange={(e) => setCodigo(e.target.value.replace(/\D/g, '').slice(0, 6))}
          />
          <div className={PIE}>
            <Boton icono="arrow-left" onClick={() => setPaso(1)}>Volver</Boton>
            <Boton variante="primary" icono="shield-check" ocupado={ocupado} disabled={codigo.length !== 6} onClick={() => void confirmar()}>
              Confirmar y activar
            </Boton>
          </div>
        </form>
      )}

      {paso === 3 && <Codigos codigos={codigos} usuario={usuario} onListo={onListo} />}
    </div>
  );
}
