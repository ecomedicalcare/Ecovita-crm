import { useEffect, useRef, useState } from 'react';
import { Icono } from '@/kit';
import {
  CargandoValidacion,
  ErrorValidacion,
  PaginaValidacion,
  VIDRIO,
  type CentroPublico,
} from '@/components/ecognia/Validacion';
import { Pasos } from '@/components/ecognia/Pasos';
import { useConsulta } from '@/lib/consulta';
import { cn } from '@/lib/utils';
import { B, pedirConfig } from './api';
import { Confirmar, Resumen } from './Confirmar';
import { PasoDatos } from './PasoDatos';
import { PasoHorario } from './PasoHorario';
import { PasoServicio } from './PasoServicio';
import { BarraMovil, BotonFijo } from './Movil';
import { ResumenReserva } from './ResumenReserva';
import { PASOS, useReserva } from './useReserva';

const TITULOS = [
  '¿Qué servicio necesitas?',
  '¿Qué día te queda mejor?',
  '¿Quién viene a la cita?',
  'Revisa y confirma',
];
const SUBS = [
  'Busca o elige en la lista: al tocarlo pasas al día y la hora.',
  'Solo ves las horas donde cabe tu estudio.',
  'Solo lo necesario para confirmar tu cita.',
  'La cita queda pendiente hasta que la clínica te la confirme.',
];

/**
 * /reservar (lim-3; res-2, maqueta A, Carlos 10-dic-2026): la reserva de citas pública de la clínica, para enlazarla desde
 * las redes y la página web. Sin sesión: servicio → día y hora libres → datos → confirmar, con el paso en la URL y «Tu cita»
 * fijo al lado (debajo en tablet vertical y celular). La cita entra a la Agenda con origen «web» y estado pendiente.
 */
export default function PaginaReservar() {
  const c = useConsulta(B, pedirConfig, { frescoMs: 300_000 });
  const cfg = c.datos;
  const r = useReserva(cfg);
  const k = cfg?.clinica;
  const centro: CentroPublico | null = k
    ? {
        nombre: k.nombre || 'Reserva de citas',
        logo: k.logo,
        telefono: k.telefono,
        whatsapp: k.whatsapp,
        direccion: k.direccion,
      }
    : null;
  const titulo = useRef<HTMLHeadingElement>(null);
  // Dirección del deslizamiento: se calcula al pintar (estado del render anterior), no en un efecto, para que no cambie
  // a mitad de la animación si la página se vuelve a pintar.
  const [previo, setPrevio] = useState(r.paso);
  const [atras, setAtras] = useState(false);
  if (previo !== r.paso) {
    setPrevio(r.paso);
    setAtras(r.paso < previo);
  }
  const abierto = useRef(true);
  // Al cambiar de paso, el foco va al título (lectores de pantalla y teclado); no al abrir la página.
  useEffect(() => {
    if (abierto.current) {
      abierto.current = false;
      return;
    }
    titulo.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }, [r.paso]);
  return (
    <PaginaValidacion
      titulo={`Reservar cita · ${k?.nombre || 'Ecognia'}`}
      centro={centro}
      sub="Reserva tu cita en línea"
      provista="Reservas de"
      amplia
      movilApp={!!cfg && !c.error && !r.hecho}
      abajo={
        cfg && !c.error && !r.hecho ? (
          <>
            <div aria-hidden className="box-content h-32 pb-zona-segura lg:hidden" />
            <BotonFijo r={r} />
          </>
        ) : null
      }
    >
      {c.error ? (
        <ErrorValidacion
          titulo="No se pudo abrir la reserva"
          mensaje={c.error}
          ayuda="Vuelve a intentarlo en unos minutos o llama a la clínica."
        />
      ) : !cfg ? (
        <CargandoValidacion texto="Cargando…" />
      ) : r.hecho ? (
        <section role="status" className={cn(VIDRIO, 'grid gap-4 p-6 max-sm:p-4')}>
          <div className="grid justify-items-center gap-2 text-center">
            <span className="grid size-14 place-items-center rounded-full bg-ok/10 text-ok-texto">
              <Icono n="circle-check" className="size-7" />
            </span>
            <h1 className="m-0 text-xl font-bold tracking-tight">Tu cita quedó registrada</h1>
            <p className="m-0 max-w-110 text-sm text-muted-foreground">
              {r.hecho.msg} Número de reserva: <b className="text-foreground tabular-nums">#{r.hecho.id}</b>.
            </p>
          </div>
          <Resumen r={r} />
          <p className="m-0 text-center text-sm text-muted-foreground">
            Si necesitas cambiarla o cancelarla, usa el botón «Cambiar o cancelar mi cita» del correo de tu cita
            {k?.telefono ? ` o llama al ${k.telefono}` : ''}.
          </p>
        </section>
      ) : (
        <section
          className={cn(
            VIDRIO,
            'grid gap-6 p-6',
            'max-md:rounded-none max-md:border-0 max-md:bg-transparent max-md:p-0 max-md:shadow-none max-md:backdrop-blur-none',
          )}
        >
          <BarraMovil r={r} clinica={k?.nombre || 'Reserva de citas'} />
          <Pasos pasos={PASOS} actual={r.paso} abrir={r.setPaso} etiqueta="Pasos de la reserva" />
          <div className="grid gap-6 lg:grid-cols-3 lg:items-start">
            {/* res-3: cada paso entra deslizándose de lado (al revés si se vuelve); sin movimiento si se pidió reducirlo. */}
            <div
              key={r.paso}
              className={cn(
                'grid min-w-0 content-start gap-6 lg:col-span-2',
                'animable:animate-in animable:duration-280 animable:fade-in-0',
                atras ? 'animable:slide-in-from-left-8' : 'animable:slide-in-from-right-8',
              )}
            >
              <hgroup className="grid gap-2">
                <h1 ref={titulo} tabIndex={-1} className="m-0 text-xl font-bold tracking-tight outline-none">
                  {TITULOS[r.paso]}
                </h1>
                <p className="m-0 text-sm text-muted-foreground">{SUBS[r.paso]}</p>
              </hgroup>
              {r.paso === 0 && <PasoServicio cfg={cfg} r={r} />}
              {r.paso === 1 && <PasoHorario cfg={cfg} r={r} />}
              {r.paso === 2 && <PasoDatos r={r} />}
              {r.paso === 3 && <Confirmar cfg={cfg} r={r} />}
            </div>
            <ResumenReserva r={r} className="lg:sticky lg:top-6" />
          </div>
        </section>
      )}
    </PaginaValidacion>
  );
}
