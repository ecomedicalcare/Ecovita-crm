import { guardarDatos, leerDatos, olvidarDatos } from './recordar';
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { MENSAJES_RESERVA, type ConfigReserva, type RespuestaReserva } from '@ecovita/shared';
import { avanceDatos, cuerpoV2, erroresDe, ORDEN, VACIO, type CampoDatos, type Datos, type Errores } from './datos';
import type { CaptchaApi } from '@/components/ecognia/Captcha';
import { ErrorApi } from '@/lib/api';
import { enviarReserva } from './api';

/** Los cuatro pasos de la reserva y la pantalla final. */
/** res-7 (R7, Carlos 14-dic-2026): tres pasos; los datos y el envío van juntos (la revisión está en «Su cita»). */
export const PASOS = ['Servicio', 'Día y hora', 'Sus datos'] as const;
export type { Datos, Errores } from './datos';

/** res-2: el paso que se puede abrir es el primero que falta; uno más adelante pedido por la URL no se abre. */
export const pasoPermitido = (servicio: boolean, hora: boolean) => (!servicio ? 0 : !hora ? 1 : 2);

/** `?item=12&fecha=2026-12-28&hora=09:30`; null si falta algo o no tiene forma de turno (el servidor lo revisa al guardar). */
export function turnoDe(sp: URLSearchParams) {
  const item = Number(sp.get('item')),
    fecha = sp.get('fecha') ?? '',
    hora = sp.get('hora') ?? '';
  return Number.isInteger(item) && item > 0 && /^\d{4}-\d{2}-\d{2}$/.test(fecha) && /^\d{2}:\d{2}$/.test(hora)
    ? { item, fecha, hora }
    : null;
}

/**
 * Estado de /reservar: el paso abierto (en la URL, `?paso=1…3`, para que «Atrás» del navegador funcione), lo elegido y el
 * envío. En la URL va solo el número del paso, nunca datos del paciente. Las reglas de los campos son las de
 * `ReservaWebSchema` (las mismas que revisa la API); el día y la hora los vuelve a revisar el servidor al guardar.
 */
export function useReserva(cfg: ConfigReserva | undefined) {
  const [sp, setSp] = useSearchParams();
  const [item, setItem] = useState(0);
  const [extras, setExtras] = useState<number[]>([]);
  const [estudio, setEstudio] = useState('');
  const [fecha, setFecha] = useState('');
  const [hora, setHora] = useState('');
  const [datos, setDatos] = useState<Datos>(() => ({ ...VACIO, ...leerDatos() }));
  const [recordar, setRecordar] = useState(() => !!leerDatos());
  const [errores, setErrores] = useState<Errores>({});
  const [enviando, setEnviando] = useState(false);
  const [hecho, setHecho] = useState<RespuestaReserva | null>(null);
  const [recepcion, setRecepcion] = useState(false);
  const captcha = useRef<CaptchaApi>(null);

  const servicio = cfg?.servicios.find((s) => s.id === item) ?? null;
  const mas = extras.flatMap((id) => cfg?.servicios.find((s) => s.id === id) ?? []);
  // La cita dura lo del estudio más largo más los minutos extra por cada estudio adicional (como en la Agenda)
  const duracion = servicio?.duracion
    ? Math.max(servicio.duracion, ...mas.map((m) => m.duracion || 0)) + (cfg?.extra_estudio ?? 10) * mas.length
    : 0;
  const precio = (servicio?.precio ?? 0) + mas.reduce((t, m) => t + (m.precio || 0), 0);
  const elegido = item > 0 || estudio.trim().length >= 3;
  const pedido = Math.min(Math.max((Number(sp.get('paso')) || 1) - 1, 0), PASOS.length - 1);
  const tope = pasoPermitido(elegido, !!fecha && !!hora);
  const paso = Math.min(pedido, tope);
  /** eco-8b: el turno que la recepcionista dio por WhatsApp, Instagram o Messenger llega en el enlace. */
  const turno = turnoDe(sp);
  const irA = (n: number, reemplazar = false) => setSp(n ? { paso: String(n + 1) } : {}, { replace: reemplazar });
  // Entrar directo a un paso que todavía no se puede abrir (o recargar a mitad) devuelve al que falta.
  useEffect(() => {
    if (cfg && !turno && pedido > tope) irA(tope, true);
  }, [cfg, pedido, tope]); // eslint-disable-line react-hooks/exhaustive-deps

  const eleccion = () => ({ item, extras, estudio: servicio?.nombre ?? estudio, fecha, hora });
  /** Paso 1 sin catálogo: el estudio escrito, de 3 a 100 caracteres (la misma regla que la API). */
  const revisarEstudio = () => {
    const t = estudio.trim().length;
    const ok = item > 0 || (t >= 3 && t <= 100);
    setErrores(ok ? {} : { estudio: MENSAJES_RESERVA.estudio });
    return ok;
  };
  /** res-6 (F6): al salir de un campo se revisa solo ese campo; un error a la vez, sin pintar todo de rojo. */
  const tocar = (k: CampoDatos) => setErrores((e) => ({ ...e, [k]: erroresDe(datos, eleccion(), [k])[k] }));
  /** Al pedir seguir: todos los campos; el foco va al primero con error. */
  const revisarDatos = () => {
    const e = erroresDe(datos, eleccion(), ORDEN);
    setErrores(e);
    const primero = ORDEN.find((k) => e[k]);
    if (primero)
      requestAnimationFrame(() => {
        // Primero el campo donde se escribe; si no hay, el botón o la lista (Alternar, Seleccion, Casilla)
        const q = (sel: string) => document.querySelector<HTMLElement>(sel);
        const c = `[data-campo="${primero}"]`;
        (
          q(`:is(input,textarea)${c}, ${c} :is(input:not([aria-hidden=true]):not([type=hidden]),textarea)`) ??
          q(`${c} :is(button,[role=combobox])`)
        )?.focus();
      });
    return !primero;
  };
  /** Avance del paso abierto (0 a 1), para la barra por tramos: se llena en vivo mientras se elige o se escribe. */
  const avance = [elegido ? 1 : 0, (fecha ? 0.5 : 0) + (hora ? 0.5 : 0), avanceDatos(datos, eleccion())][paso] ?? 0;
  const puede = [elegido, !!fecha && !!hora, true][paso] ?? false;
  const seguir = () => {
    if (paso === 0 && !revisarEstudio()) return;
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
      setExtras([]);
    }
    setItem(id);
    setErrores({});
    irA(1);
  };
  const elegirFecha = (f: string, h = '') => {
    setFecha(f);
    setHora(h);
  };
  /** eco-8: el turno que encontró la recepcionista en línea; se sigue en «Sus datos» con el formulario de siempre. */
  const elegirTurno = (id: number, f: string, h: string) => {
    setItem(id);
    elegirFecha(f, h);
    setRecepcion(true);
    setErrores({});
    irA(2);
  };
  // Se toma una sola vez y se quita de la dirección; si el servicio ya no se reserva en línea, se empieza desde el principio.
  useEffect(() => {
    if (!cfg || !turno) return;
    if (!cfg.servicios.some((s) => s.id === turno.item)) return irA(0, true);
    setItem(turno.item);
    elegirFecha(turno.fecha, turno.hora);
    setRecepcion(true);
    irA(2, true);
  }, [cfg]); // eslint-disable-line react-hooks/exhaustive-deps
  const cambiar = <K extends CampoDatos>(k: K, v: Datos[K]) => {
    setDatos((d) => ({ ...d, [k]: v }));
    // Se limpia al corregir (el error vuelve, si sigue, al salir del campo)
    setErrores((e) => (e[k] ? { ...e, [k]: undefined } : e));
  };
  /** Último paso: se revisan los datos (foco al primer error) y, si están bien, se envía. */
  const enviar = async () => {
    if (!revisarDatos()) return;
    const token = cfg?.captcha.tipo ? (captcha.current?.token() ?? '') : '';
    if (cfg?.captcha.tipo && !token) return;
    setEnviando(true);
    setErrores({});
    try {
      const r = await enviarReserva({
        ...cuerpoV2(datos, eleccion()),
        captcha: token,
        ...(recepcion && { recepcion }),
      });
      if (recordar) guardarDatos(datos);
      else olvidarDatos();
      setHecho(r);
    } catch (e) {
      setErrores({
        envio:
          e instanceof ErrorApi ? e.message : 'No se pudo enviar la reserva. Revise su conexión e inténtelo de nuevo.',
      });
      captcha.current?.reiniciar();
    } finally {
      setEnviando(false);
    }
  };
  return {
    paso,
    avance,
    setPaso: (n: number) => irA(n),
    item,
    elegirServicio,
    extras,
    mas,
    duracion,
    precio,
    /** Agregar o quitar un estudio más: cambia cuánto dura la cita, así que la hora se vuelve a elegir. */
    alternarExtra: (id: number) => {
      setExtras((x) => (x.includes(id) ? x.filter((y) => y !== id) : [...x, id].slice(0, 2)));
      setHora('');
    },
    estudio,
    setEstudio,
    fecha,
    elegirFecha,
    elegirTurno,
    hora,
    setHora,
    datos,
    cambiar,
    tocar,
    errores,
    enviando,
    hecho,
    captcha,
    servicio,
    puede,
    seguir,
    volver,
    enviar,
    recordar,
    setRecordar,
    olvidar: () => {
      olvidarDatos();
      setRecordar(false);
      setDatos(VACIO);
    },
  };
}
export type Reserva = ReturnType<typeof useReserva>;
