import { useEffect, useMemo, useRef, useState } from 'react';
import qrcode from 'qrcode-generator';
import { Boton, Icono, toast } from '@/kit';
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
    <div className="eco-pf-asistente">
      <ol className="eco-pf-pasos" aria-label="Pasos">
        {['Escanear', 'Confirmar', 'Guardar códigos'].map((t, i) => (
          <li key={t} className={paso === i + 1 ? 'is-actual' : paso > i + 1 ? 'is-hecho' : undefined}>
            <span>{paso > i + 1 ? <Icono n="check" /> : i + 1}</span> {t}
          </li>
        ))}
      </ol>

      {paso === 1 && (
        <div className="eco-pf-paso">
          <p className="ck-hint">Abre Google Authenticator, Microsoft Authenticator o Authy y escanea este código.</p>
          <div className="eco-pf-qr" role="img" aria-label="Código QR para tu app autenticadora" dangerouslySetInnerHTML={{ __html: svg }} aria-busy={!ini} />
          {ini && (
            <details className="eco-pf-mas">
              <summary>
                <Icono n="keyboard" /> No puedo escanear
              </summary>
              <p className="ck-hint">Escribe esta clave en la app (tipo «basada en tiempo»):</p>
              <code className="eco-pf-secreto">{ini.secreto.replace(/(.{4})/g, '$1 ').trim()}</code>
            </details>
          )}
          <div className="eco-pf-pie">
            <Boton onClick={onCancelar}>Cancelar</Boton>
            <Boton variante="primary" icono="arrow-right" disabled={!ini} onClick={() => setPaso(2)}>
              Ya lo escaneé
            </Boton>
          </div>
        </div>
      )}

      {paso === 2 && (
        <form className="eco-pf-paso" onSubmit={confirmar}>
          <p className="ck-hint">Escribe el código de 6 dígitos que muestra la app.</p>
          <input
            ref={campo}
            className="ck-input eco-pf-otp"
            placeholder="000000"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            aria-label="Código de 6 dígitos"
            value={codigo}
            onChange={(e) => setCodigo(e.target.value.replace(/\D/g, '').slice(0, 6))}
          />
          <div className="eco-pf-pie">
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
