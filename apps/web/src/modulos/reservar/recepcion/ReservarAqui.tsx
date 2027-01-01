import { hora as hora12, idioma, t } from '../idioma';
import { useRef, useState } from 'react';
import { citaPorChatSchema, formatoTelefono, type ConfigReserva } from '@ecovita/shared';
import { Boton, Seleccion } from '@/kit';
import { Aviso } from '@/components/ecognia/Bloques';
import { Captcha, type CaptchaApi } from '@/components/ecognia/Captcha';
import { Campo } from '@/components/ecognia/Campos';
import { Casilla } from '@/components/ecognia/Chips';
import { ErrorApi } from '@/lib/api';
import { temaAcceso } from '@/marco/hojaPublica';
import { diaLargo } from '../fechas';
import { enviarCita, type TurnoElegido } from './useRecepcion';

type Clave = 'nombre' | 'telefono' | 'email' | 'acepta';
const CLAVES: Clave[] = ['nombre', 'telefono', 'email', 'acepta'];
export const DATOS_VACIOS = { nombre: '', telefono: '', email: '', ars_id: '0', acepta: false };
export type DatosChat = typeof DATOS_VACIOS;

/**
 * Ronda 5 (Carlos, 1-ene-2027) · Terminar la reserva sin salir del chat: la cita elegida arriba y solo lo necesario abajo. Los
 * datos van en este formulario, con consentimiento y verificación, nunca en la conversación ni hacia la IA.
 */
export function ReservarAqui({ cfg, elegido, d, setD, listo, otraHora, volver }: {
  cfg: ConfigReserva; elegido: TurnoElegido; d: DatosChat; setD: (d: DatosChat) => void;
  listo: (r: { codigo: string; estado: string }) => void; otraHora: () => void; volver: () => void;
}) {
  const s = cfg.servicios.find((x) => x.id === elegido.item);
  const [e, setE] = useState<Partial<Record<Clave | 'envio', string>>>({}), [ocupada, setOcupada] = useState(false), [enviando, setEnviando] = useState(false);
  const captcha = useRef<CaptchaApi>(null), form = useRef<HTMLFormElement>(null);
  // «error» vacío apaga el aviso propio de Campo, que es para el personal (de tú y solo en español)
  const poner = <K extends keyof DatosChat>(k: K, v: DatosChat[K]) => { setD({ ...d, [k]: v }); setE((x) => ({ ...x, [k]: undefined })); };
  const cuerpo = { ...elegido, ...d, ars_id: Number(d.ars_id), idioma: idioma() };
  const errores = () => {
    const r = citaPorChatSchema.safeParse(cuerpo), out: Partial<Record<Clave, string>> = {};
    if (!r.success) for (const i of r.error.issues) out[i.path[0] as Clave] ??= i.message;
    return out;
  };
  const tocar = (k: Clave) => setE((x) => ({ ...x, [k]: errores()[k] }));
  const enviar = async () => {
    const malos = errores(), primero = CLAVES.find((k) => malos[k]);
    setE(malos);
    if (primero) return form.current?.querySelector<HTMLElement>(`[data-campo="${primero}"] :is(input:not([aria-hidden=true]),button)`)?.focus();
    const token = cfg.captcha.tipo ? (captcha.current?.token() ?? '') : '';
    if (cfg.captcha.tipo && !token) return;
    setEnviando(true);
    try {
      listo(await enviarCita({ ...cuerpo, captcha: token }));
    } catch (x) {
      setOcupada(x instanceof ErrorApi && x.codigo === 'ocupada');
      setE({ envio: (x as Error).message || 'No se pudo enviar. Revise su conexión e inténtelo de nuevo.' });
      captcha.current?.reiniciar();
      setEnviando(false);
    }
  };
  return (
    <form ref={form} noValidate className="grid content-start gap-6" onSubmit={(x) => { x.preventDefault(); void enviar(); }}>
      <section aria-label={t('Su cita')} className="grid gap-2 border-b border-border pb-6">
        <p className="m-0 font-semibold break-words">{s?.nombre}</p>
        <p className="m-0 text-sm text-muted-foreground tabular-nums first-letter:uppercase">{diaLargo(elegido.fecha)}, <span className="whitespace-nowrap">{hora12(elegido.hora)}</span></p>
        <div><Boton type="button" variante="soft" className="min-h-12" disabled={enviando} onClick={otraHora}>{t('Ver otras horas')}</Boton></div>
      </section>
      <div data-campo="nombre"><Campo etiqueta={t('Nombre y apellido del paciente')} obligatorio autoFocus autoComplete="name" maxLength={120} value={d.nombre} error={t(e.nombre ?? '')} onChange={(x) => poner('nombre', x.target.value)} onBlur={() => d.nombre && tocar('nombre')} /></div>
      <div data-campo="telefono"><Campo etiqueta={t('Teléfono')} obligatorio type="tel" inputMode="numeric" autoComplete="tel-national" maxLength={14} placeholder="(809) 555-0100" value={d.telefono} error={t(e.telefono ?? '')} onChange={(x) => poner('telefono', formatoTelefono(x.target.value))} onBlur={() => d.telefono && tocar('telefono')} /></div>
      {cfg.ars.length > 0 && (
        <Seleccion etiqueta={t('Seguro médico')} valor={d.ars_id} onCambiar={(v) => poner('ars_id', v)} opciones={[{ valor: '0', etiqueta: t('Sin seguro') }, ...cfg.ars.map((a) => ({ valor: String(a.id), etiqueta: a.nombre }))]} />
      )}
      <div data-campo="email"><Campo etiqueta={t('Correo')} type="email" autoComplete="email" maxLength={150} value={d.email} error={t(e.email ?? '')} ayuda={t('Opcional: ahí le llega la cita y el enlace para cambiarla.')} onChange={(x) => poner('email', x.target.value)} onBlur={() => d.email && tocar('email')} /></div>
      <div data-campo="acepta" className="grid gap-2">
        <Casilla checked={d.acepta} onCheckedChange={(v) => poner('acepta', v === true)} aria-invalid={e.acepta ? true : undefined} aria-describedby={e.acepta ? 'error-acepta' : undefined} className="pointer-coarse:min-h-12"
          etiqueta={<span className="block">{t('Acepto el')} <a href="/privacidad" target="_blank" rel="noopener" className="text-primary dark:text-primary-claro underline underline-offset-4">{t('aviso de privacidad')}</a> {t('y que la clínica use estos datos para gestionar la cita.')}</span>} />
        {e.acepta && <p id="error-acepta" role="alert" className="m-0 text-sm text-destructive">{t(e.acepta)}</p>}
      </div>
      {cfg.captcha.tipo && <Captcha ref={captcha} tipo={cfg.captcha.tipo} sitekey={cfg.captcha.sitekey} accion="reserva" activo boton={t('Reservar cita')} oscuro={temaAcceso() === 'dark'} />}
      {e.envio && (
        <Aviso tono="peligro" titulo={t('No se pudo reservar')} accion={ocupada ? <Boton type="button" variante="soft" className="min-h-12" onClick={otraHora}>{t('Ver otras horas')}</Boton> : undefined}>
          <span className="whitespace-pre-line">{t(e.envio)}</span>
        </Aviso>
      )}
      <div className="flex flex-wrap gap-2">
        <Boton variante="primary" type="submit" className="min-h-12 flex-1" disabled={enviando} aria-busy={enviando}>{t(enviando ? 'Reservando…' : 'Reservar cita')}</Boton>
        <Boton type="button" variante="ghost" className="min-h-12" disabled={enviando} onClick={volver}>{t('Volver')}</Boton>
      </div>
    </form>
  );
}
