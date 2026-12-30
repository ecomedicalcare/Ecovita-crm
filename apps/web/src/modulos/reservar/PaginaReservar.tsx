import { t, useIdioma } from './idioma';
import { CambiarIdioma } from './CambiarIdioma';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ErrorValidacion,
  PaginaValidacion,
  VIDRIO,
  type CentroPublico,
} from '@/components/ecognia/Validacion';
import { BarraTramos } from '@/components/ecognia/BarraTramos';
import { Icono, Boton } from '@/kit';
import { EsqueletoReserva } from './EsqueletoReserva';
import { useConsulta } from '@/lib/consulta';
import { cn } from '@/lib/utils';
import { B, pedirConfig } from './api';
import { EnvioReserva } from './EnvioReserva';
import { PasoDatos } from './PasoDatos';
import { PasoHorario } from './PasoHorario';
import { PasoServicio } from './PasoServicio';
import { BarraMovilReserva, BotonFijoReserva } from './Movil';
import { CabeceraReserva, ContactoMovil } from './CabeceraReserva';
import { SinReserva } from './SinReserva';
import { Listo } from './Listo';
import { ResumenReserva } from './ResumenReserva';
import { BotonRecepcion } from './recepcion/BotonRecepcion';
import { PASOS, useReserva } from './useReserva';

const Recepcion = lazy(() => import('./recepcion/Recepcion'));

// res-5 (R11, Carlos 14-dic-2026): al paciente se le trata de usted (docs/marca-ecognia.md §8).
const TITULOS = ['¿Qué servicio necesita?', '¿Qué día le queda mejor?', '¿Quién viene a la cita?'];
const SUBS = [
  'Búsquelo o elíjalo en la lista. Al tocarlo pasa al día y la hora.',
  'Solo ve los turnos donde cabe su estudio.',
  'Revise «Su cita» y reserve: si el turno sigue libre, queda confirmada al instante.',
];

/**
 * /reservar (lim-3; res-2, maqueta A, Carlos 10-dic-2026): la reserva de citas pública de la clínica, para enlazarla desde
 * las redes y la página web. Sin sesión: servicio → día y hora libres → datos y reservar (res-7), con el paso en la URL y «Tu cita»
 * fijo al lado (debajo en tablet vertical y celular). La cita entra a la Agenda con origen «web», confirmada si el turno sigue libre.
 */
export default function PaginaReservar() {
  useIdioma(); // al cambiar de idioma se vuelve a pintar toda la página
  const c = useConsulta(B, pedirConfig, { frescoMs: 300_000 });
  const cfg = c.datos;
  const r = useReserva(cfg);
  const k = cfg?.clinica;
  const centro: CentroPublico | null = k
    ? {
        nombre: k.nombre || t('Reserva de citas'),
        logo: k.logo,
        logoOscuro: k.logoOscuro,
        telefono: k.telefono,
        whatsapp: k.whatsapp,
        direccion: k.direccion,
      }
    : null;
  // eco-8: la recepcionista en línea se carga al abrirla y conserva la conversación al cerrarla; /reservar?ayuda=1 la abre sola
  const [sp] = useSearchParams();
  const [ayuda, setAyuda] = useState(() => (sp.get('ayuda') === '1' ? 'abierta' : ''));
  const conRecepcion = !!cfg?.recepcion && !c.error && !r.hecho;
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
      titulo={`${t('Reservar cita')} · ${k?.nombre || 'Ecognia'}`}
      centro={centro}
      sub={t('Reserve su cita en línea')}
      provista={t('Reservas de')}
      amplia
      movilApp={!!cfg && !c.error && !r.hecho}
      sinCabecera={!!cfg && !c.error && !r.hecho}
      // res-1: con la reserva apagada no hay servicio que elegir, así que no va la barra de abajo
      abajo={cfg?.disponible && !c.error && !r.hecho ? <BotonFijoReserva r={r} /> : null}
    >
      {c.error ? (
        // UI-RS-002 (auditoría 29-dic-2026): al paciente no se le muestra el código del error, y tiene salida
        <ErrorValidacion
          titulo={t('No pudimos abrir la reserva')}
          mensaje={t('No pudimos cargar los servicios y horarios en este momento.')}
          ayuda={t('Inténtelo de nuevo. Si sigue igual, llame a la clínica.')}
        >
          <div className="flex justify-center px-6 pb-8">
            <Boton variante="primary" type="button" tamano="lg" className="h-12 px-6" onClick={() => c.recargar()}>
              <Icono n="rotate-cw" /> {t('Intentar de nuevo')}
            </Boton>
          </div>
        </ErrorValidacion>
      ) : !cfg ? (
        <EsqueletoReserva />
      ) : r.hecho ? (
        <Listo r={r} clinica={k} />
      ) : (
        <section
          className={cn(
            VIDRIO,
            'grid gap-6 p-6',
            'max-md:rounded-none max-md:border-0 max-md:bg-transparent max-md:p-0 max-md:shadow-none max-md:backdrop-blur-none',
          )}
        >
          <CabeceraReserva clinica={cfg.clinica} />
          {!cfg.disponible ? <SinReserva clinica={cfg.clinica} /> : <>
          <BarraMovilReserva r={r} clinica={cfg.clinica} />
          <BarraTramos
            pasos={PASOS.map((p) => t(p))}
            actual={r.paso}
            avance={r.avance}
            abrir={r.setPaso}
            etiqueta={t('Pasos de la reserva')}
            textos={{ paso: t('Paso'), de: t('de'), completado: t('completado') }}
          />
          <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-3 lg:items-start">
            {/* res-3: cada paso entra deslizándose de lado (al revés si se vuelve); sin movimiento si se pidió reducirlo. */}
            <div
              key={r.paso}
              className={cn(
                'grid min-w-0 grid-cols-1 content-start gap-6 lg:col-span-2',
                'animable:animate-in animable:dur-entrada animable:fade-in-0',
                atras ? 'animable:slide-in-from-left-8' : 'animable:slide-in-from-right-8',
              )}
            >
              <div className="flex min-w-0 flex-wrap items-start justify-between gap-4">
                <hgroup className="grid min-w-0 flex-1 basis-64 gap-2">
                  <h1 ref={titulo} tabIndex={-1} className="m-0 text-xl font-bold tracking-tight outline-none">
                    {t(TITULOS[r.paso] ?? '')}
                  </h1>
                  <p className="m-0 text-sm text-muted-foreground">{t(SUBS[r.paso] ?? '')}</p>
                </hgroup>
                <CambiarIdioma />
              </div>
              {r.paso === 0 && <ContactoMovil clinica={cfg.clinica} />}
              {r.paso === 0 && <PasoServicio cfg={cfg} r={r} />}
              {r.paso === 1 && <PasoHorario cfg={cfg} r={r} />}
              {r.paso === 2 && <PasoDatos cfg={cfg} r={r} />}
              {r.paso === 2 && <EnvioReserva cfg={cfg} r={r} />}
            </div>
            <ResumenReserva cfg={cfg} r={r} className="lg:sticky lg:top-6" />
          </div>
          </>}
        </section>
      )}
      {conRecepcion && ayuda !== 'abierta' && <BotonRecepcion sobreBarra={!!cfg?.disponible} onClick={() => setAyuda('abierta')} />}
      {conRecepcion && ayuda && (
        <Suspense fallback={null}>
          <Recepcion cfg={cfg} abierta={ayuda === 'abierta'} cambiar={(v) => setAyuda(v ? 'abierta' : 'cerrada')} elegirTurno={r.elegirTurno} />
        </Suspense>
      )}
    </PaginaValidacion>
  );
}
