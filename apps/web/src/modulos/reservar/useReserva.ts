import { useRef, useState } from 'react';
import { ReservaWebSchema, type ConfigReserva } from '@ecovita/shared';
import type { CaptchaApi } from '@/components/ecognia/Captcha';
import { ErrorApi } from '@/lib/api';
import { enviarReserva } from './api';

/** Los cuatro pasos de la reserva y la pantalla final. */
export const PASOS = ['Servicio', 'Día y hora', 'Tus datos', 'Confirmar'] as const;
export interface Datos { nombre: string; documento: string; telefono: string; email: string; mensaje: string }
const VACIO: Datos = { nombre: '', documento: '', telefono: '', email: '', mensaje: '' };
export type Errores = Partial<Record<keyof Datos | 'estudio' | 'envio', string>>;

/**
 * Estado de /reservar: el paso abierto, lo elegido y el envío. Las reglas de los campos son las de `ReservaWebSchema`
 * (las mismas que revisa la API); el día y la hora los vuelve a revisar el servidor al guardar.
 */
export function useReserva(cfg: ConfigReserva | undefined) {
  const [paso, setPaso] = useState(0);
  const [item, setItem] = useState(0);
  const [estudio, setEstudio] = useState('');
  const [fecha, setFecha] = useState('');
  const [hora, setHora] = useState('');
  const [datos, setDatos] = useState<Datos>(VACIO);
  const [errores, setErrores] = useState<Errores>({});
  const [enviando, setEnviando] = useState(false);
  const [hecho, setHecho] = useState<{ id: number; msg: string } | null>(null);
  const captcha = useRef<CaptchaApi>(null);

  const servicio = cfg?.servicios.find((s) => s.id === item) ?? null;
  const cuerpo = () => ({ ...datos, item_id: item, estudio: servicio?.nombre ?? estudio, fecha, hora });
  /** Revisa los campos del paso con el esquema compartido; devuelve true si se puede seguir. */
  const revisar = (campos: (keyof Errores)[]) => {
    const r = ReservaWebSchema.safeParse(cuerpo());
    const e: Errores = {};
    if (!r.success) for (const i of r.error.issues) { const k = i.path[0] as keyof Errores; if (campos.includes(k) && !e[k]) e[k] = i.message; }
    setErrores(e);
    return !Object.keys(e).length;
  };
  const puede = [item > 0 || estudio.trim().length >= 3, !!fecha && !!hora, true, true][paso] ?? false;
  const seguir = () => {
    if (paso === 0 && !revisar(['estudio'])) return;
    if (paso === 2 && !revisar(['nombre', 'documento', 'telefono', 'email', 'mensaje'])) return;
    setErrores({});
    setPaso((p) => Math.min(p + 1, PASOS.length - 1));
  };
  const volver = () => { setErrores({}); setPaso((p) => Math.max(p - 1, 0)); };
  const elegirFecha = (f: string) => { setFecha(f); setHora(''); };
  const enviar = async () => {
    const token = cfg?.captcha.tipo ? (captcha.current?.token() ?? '') : '';
    if (cfg?.captcha.tipo && !token) return;
    setEnviando(true);
    setErrores({});
    try {
      const r = await enviarReserva({ ...cuerpo(), captcha: token });
      setHecho({ id: r.id, msg: r.msg });
    } catch (e) {
      setErrores({ envio: e instanceof ErrorApi ? e.message : 'No se pudo enviar la reserva. Revisa tu conexión e inténtalo de nuevo.' });
      captcha.current?.reiniciar();
    } finally {
      setEnviando(false);
    }
  };
  return {
    paso, setPaso, item, setItem, estudio, setEstudio, fecha, elegirFecha, hora, setHora, datos,
    cambiar: (k: keyof Datos, v: string) => setDatos((d) => ({ ...d, [k]: v })),
    errores, enviando, hecho, captcha, servicio, puede, seguir, volver, enviar,
  };
}
export type Reserva = ReturnType<typeof useReserva>;
