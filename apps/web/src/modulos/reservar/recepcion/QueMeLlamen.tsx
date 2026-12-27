import { useRef, useState } from 'react';
import { formatoTelefono, mensajeRecepcionSchema, type ConfigReserva } from '@ecovita/shared';
import { Aviso } from '@/components/ecognia/Bloques';
import { Captcha, type CaptchaApi } from '@/components/ecognia/Captcha';
import { Campo, CampoArea } from '@/components/ecognia/Campos';
import { Casilla } from '@/components/ecognia/Chips';
import { Button } from '@/components/ui/button';
import { temaAcceso } from '@/marco/hojaPublica';
import { enviarMensaje } from './useRecepcion';

type Clave = 'nombre' | 'telefono' | 'mensaje' | 'acepta';
const CLAVES: Clave[] = ['nombre', 'telefono', 'mensaje', 'acepta'];

/** eco-8 · «Que me llamen»: lo único de la recepcionista que pide datos, con consentimiento y verificación como la reserva. */
export function QueMeLlamen({ cfg, listo, volver }: { cfg: ConfigReserva; listo: (texto: string, urgente: boolean) => void; volver: () => void }) {
  const [d, setD] = useState({ nombre: '', telefono: '', mensaje: '', acepta: false });
  const [e, setE] = useState<Partial<Record<Clave | 'envio', string>>>({});
  const [enviando, setEnviando] = useState(false);
  const captcha = useRef<CaptchaApi>(null);
  const form = useRef<HTMLFormElement>(null);
  const poner = <K extends Clave>(k: K, v: (typeof d)[K]) => { setD((x) => ({ ...x, [k]: v })); setE((x) => ({ ...x, [k]: undefined })); };
  const errores = () => {
    const r = mensajeRecepcionSchema.safeParse(d), out: Partial<Record<Clave, string>> = {};
    if (!r.success) for (const i of r.error.issues) out[i.path[0] as Clave] ??= i.message;
    return out;
  };
  const tocar = (k: Clave) => setE((x) => ({ ...x, [k]: errores()[k] }));
  const enviar = async () => {
    const malos = errores(), primero = CLAVES.find((k) => malos[k]);
    setE(malos);
    if (primero) return form.current?.querySelector<HTMLElement>(`[data-campo="${primero}"] :is(input:not([aria-hidden=true]),textarea,button)`)?.focus();
    const token = cfg.captcha.tipo ? (captcha.current?.token() ?? '') : '';
    if (cfg.captcha.tipo && !token) return;
    setEnviando(true);
    try {
      const r = await enviarMensaje({ ...d, captcha: token });
      listo(r.texto, r.urgente);
    } catch (x) {
      setE({ envio: (x as Error).message || 'No se pudo enviar. Revise su conexión e inténtelo de nuevo.' });
      captcha.current?.reiniciar();
      setEnviando(false);
    }
  };
  return (
    <form ref={form} noValidate className="grid content-start gap-6" onSubmit={(x) => { x.preventDefault(); void enviar(); }}>
      <p className="m-0 text-sm text-muted-foreground">Déjenos sus datos y la clínica le llama en su horario de atención. Si es una emergencia, llame al 911.</p>
      <div data-campo="nombre"><Campo etiqueta="Nombre y apellido" obligatorio autoFocus autoComplete="name" maxLength={120} value={d.nombre} error={e.nombre} onChange={(x) => poner('nombre', x.target.value)} onBlur={() => d.nombre && tocar('nombre')} /></div>
      <div data-campo="telefono"><Campo etiqueta="Teléfono" obligatorio type="tel" inputMode="numeric" autoComplete="tel-national" maxLength={14} placeholder="(809) 555-0100" value={d.telefono} error={e.telefono} onChange={(x) => poner('telefono', formatoTelefono(x.target.value))} onBlur={() => d.telefono && tocar('telefono')} /></div>
      <div data-campo="mensaje"><CampoArea etiqueta="¿En qué le ayudamos?" obligatorio rows={3} maxLength={500} value={d.mensaje} error={e.mensaje} onChange={(x) => poner('mensaje', x.target.value)} onBlur={() => d.mensaje && tocar('mensaje')} /></div>
      <div data-campo="acepta" className="grid gap-2">
        <Casilla checked={d.acepta} onCheckedChange={(v) => poner('acepta', v === true)} aria-invalid={e.acepta ? true : undefined} className="pointer-coarse:min-h-12"
          etiqueta={<span className="block">Acepto el <a href="/privacidad" target="_blank" rel="noopener" className="text-primary dark:text-primary-claro underline underline-offset-4">aviso de privacidad</a> y que la clínica use estos datos para llamarme.</span>} />
        {e.acepta && <p role="alert" className="m-0 text-sm text-destructive">{e.acepta}</p>}
      </div>
      {cfg.captcha.tipo && <Captcha ref={captcha} tipo={cfg.captcha.tipo} sitekey={cfg.captcha.sitekey} accion="reserva" activo boton="Enviar" oscuro={temaAcceso() === 'dark'} />}
      {e.envio && <Aviso tono="peligro" titulo="No se pudo enviar">{e.envio}</Aviso>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" className="h-12 flex-1" disabled={enviando} aria-busy={enviando}>{enviando ? 'Enviando…' : 'Enviar'}</Button>
        <Button type="button" variant="outline" className="h-12" disabled={enviando} onClick={volver}>Volver</Button>
      </div>
    </form>
  );
}
