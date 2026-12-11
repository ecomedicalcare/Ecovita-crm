import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ReservaWebSchema, type ConfigReserva } from '@ecovita/shared';
import type { CaptchaApi } from '@/components/ecognia/Captcha';
import { ErrorApi } from '@/lib/api';
import { enviarReserva } from './api';

/** Los cuatro pasos de la reserva y la pantalla final. */
export const PASOS = ['Servicio', 'Día y hora', 'Tus datos', 'Confirmar'] as const;
export interface Datos {
  nombre: string;
  documento: string;
  telefono: string;
  email: string;
  mensaje: string;
}
const VACIO: Datos = { nombre: '', documento: '', telefono: '', email: '', mensaje: '' };
export type Errores = Partial<Record<keyof Datos | 'estudio' | 'envio', string>>;

/** res-2: el paso que se puede abrir es el primero que falta; uno más adelante pedido por la URL no se abre. */
export const pasoPermitido = (servicio: boolean, hora: boolean, datos: boolean) =>
  !servicio ? 0 : !hora ? 1 : !datos ? 2 : 3;

/**
 * Estado de /reservar: el paso abierto (en la URL, `?paso=1…4`, para que «Atrás» del navegador funcione), lo elegido y el
 * envío. En la URL va solo el número del paso, nunca datos del paciente. Las reglas de los campos son las de
 * `ReservaWebSchema` (las mismas que revisa la API); el día y la hora los vuelve a revisar el servidor al guardar.
 */
export function useReserva(cfg: ConfigReserva | undefined) {
  const [sp, setSp] = useSearchParams();
  const [item, setItem] = useState(0);
  const [estudio, setEstudio] = useState('');
  const [fecha, setFecha] = useState('');
  const [hora, setHora] = useState('');
  const [datos, setDatos] = useState<Datos>(VACIO);
  const [datosOk, setDatosOk] = useState(false);
  const [errores, setErrores] = useState<Errores>({});
  const [enviando, setEnviando] = useState(false);
  const [hecho, setHecho] = useState<{ id: number; codigo: string; msg: string } | null>(null);
  const captcha = useRef<CaptchaApi>(null);

  const servicio = cfg?.servicios.find((s) => s.id === item) ?? null;
  const elegido = item > 0 || estudio.trim().length >= 3;
  const pedido = Math.min(Math.max((Number(sp.get('paso')) || 1) - 1, 0), PASOS.length - 1);
  const tope = pasoPermitido(elegido, !!fecha && !!hora, datosOk);
  const paso = Math.min(pedido, tope);
  const irA = (n: number, reemplazar = false) => setSp(n ? { paso: String(n + 1) } : {}, { replace: reemplazar });
  // Entrar directo a un paso que todavía no se puede abrir (o recargar a mitad) devuelve al que falta.
  useEffect(() => {
    if (cfg && pedido > tope) irA(tope, true);
  }, [cfg, pedido, tope]); // eslint-disable-line react-hooks/exhaustive-deps

  const cuerpo = () => ({ ...datos, item_id: item, estudio: servicio?.nombre ?? estudio, fecha, hora });
  /** Revisa los campos del paso con el esquema compartido; devuelve true si se puede seguir. */
  const revisar = (campos: (keyof Errores)[]) => {
    const r = ReservaWebSchema.safeParse(cuerpo());
    const e: Errores = {};
    if (!r.success)
      for (const i of r.error.issues) {
        const k = i.path[0] as keyof Errores;
        if (campos.includes(k) && !e[k]) e[k] = i.message;
      }
    setErrores(e);
    return !Object.keys(e).length;
  };
  const puede = [elegido, !!fecha && !!hora, true, true][paso] ?? false;
  const seguir = () => {
    if (paso === 0 && !revisar(['estudio'])) return;
    if (paso === 2) {
      if (!revisar(['nombre', 'documento', 'telefono', 'email', 'mensaje'])) return;
      setDatosOk(true);
    }
    setErrores({});
    irA(Math.min(paso + 1, PASOS.length - 1));
  };
  const volver = () => {
    setErrores({});
    irA(Math.max(paso - 1, 0));
  };
  /** Paso 1: elegir un servicio avanza solo; si cambia, el día y la hora se vuelven a elegir. */
  const elegirServicio = (id: number) => {
    if (id !== item) {
      setFecha('');
      setHora('');
    }
    setItem(id);
    setErrores({});
    irA(1);
  };
  const elegirFecha = (f: string, h = '') => {
    setFecha(f);
    setHora(h);
  };
  const cambiar = (k: keyof Datos, v: string) => {
    setDatos((d) => ({ ...d, [k]: v }));
    setDatosOk(false);
  };
  const enviar = async () => {
    const token = cfg?.captcha.tipo ? (captcha.current?.token() ?? '') : '';
    if (cfg?.captcha.tipo && !token) return;
    setEnviando(true);
    setErrores({});
    try {
      const r = await enviarReserva({ ...cuerpo(), captcha: token });
      setHecho({ id: r.id, codigo: r.codigo, msg: r.msg });
    } catch (e) {
      setErrores({
        envio:
          e instanceof ErrorApi ? e.message : 'No se pudo enviar la reserva. Revisa tu conexión e inténtalo de nuevo.',
      });
      captcha.current?.reiniciar();
    } finally {
      setEnviando(false);
    }
  };
  return {
    paso,
    setPaso: (n: number) => irA(n),
    item,
    elegirServicio,
    estudio,
    setEstudio,
    fecha,
    elegirFecha,
    hora,
    setHora,
    datos,
    cambiar,
    errores,
    enviando,
    hecho,
    captcha,
    servicio,
    puede,
    seguir,
    volver,
    enviar,
    /** Paso 1 con lista: elegir ya avanza, así que no hace falta «Continuar» mientras no haya nada elegido. */
    sinBoton: !!cfg?.servicios.length && !item,
  };
}
export type Reserva = ReturnType<typeof useReserva>;
