import { Icono } from '@/kit';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { CargandoValidacion, ErrorValidacion, PaginaValidacion, VIDRIO, type CentroPublico } from '@/components/ecognia/Validacion';
import { useConsulta } from '@/lib/consulta';
import { cn } from '@/lib/utils';
import { B, pedirConfig } from './api';
import { Confirmar, Resumen } from './Confirmar';
import { PasoDatos } from './PasoDatos';
import { PasoHorario } from './PasoHorario';
import { PasoServicio } from './PasoServicio';
import { Pasos } from './Pasos';
import { PASOS, useReserva } from './useReserva';

/**
 * /reservar (lim-3, Carlos 10-dic-2026): la reserva de citas pública de la clínica, para enlazarla desde las redes
 * sociales y desde la página web. Sin sesión: servicio → día y hora libres → datos → confirmar. La cita entra a la Agenda
 * con origen «web» y estado pendiente. Cabecera de la clínica (empresa) y pie «con tecnología de Ecognia» (plataforma).
 */
export default function PaginaReservar() {
  const c = useConsulta(B, pedirConfig, { frescoMs: 300_000 });
  const cfg = c.datos;
  const r = useReserva(cfg);
  const k = cfg?.clinica;
  const centro: CentroPublico | null = k ? { nombre: k.nombre || 'Reserva de citas', logo: k.logo, telefono: k.telefono, whatsapp: k.whatsapp, direccion: k.direccion } : null;
  const ultimo = r.paso === PASOS.length - 1;
  return (
    <PaginaValidacion titulo={`Reservar cita · ${k?.nombre || 'Ecognia'}`} centro={centro} sub="Reserva tu cita en línea" provista="Reservas de">
      {c.error ? <ErrorValidacion titulo="No se pudo abrir la reserva" mensaje={c.error} ayuda="Vuelve a intentarlo en unos minutos o llama a la clínica." />
        : !cfg ? <CargandoValidacion texto="Cargando…" />
        : r.hecho ? (
          <section role="status" className={cn(VIDRIO, 'grid gap-4 px-5 py-6 sm:px-7')}>
            <div className="grid justify-items-center gap-2 text-center">
              <span className="grid size-14 place-items-center rounded-full bg-ok/10 text-ok-texto"><Icono n="circle-check" className="size-7" /></span>
              <h1 className="m-0 text-xl font-bold tracking-tight">Tu cita quedó registrada</h1>
              <p className="m-0 max-w-110 text-sm text-muted-foreground">{r.hecho.msg} Número de reserva: <b className="text-foreground tabular-nums">#{r.hecho.id}</b>.</p>
            </div>
            <Resumen r={r} />
            <p className="m-0 text-center text-sm text-muted-foreground">
              Si necesitas cambiarla o cancelarla, usa el botón «Cambiar o cancelar mi cita» del correo de tu cita{k?.telefono ? ` o llama al ${k.telefono}` : ''}.
            </p>
          </section>
        ) : (
          <section className={cn(VIDRIO, 'grid gap-5 px-4 py-5 sm:px-7 sm:py-6')}>
            <Pasos paso={r.paso} abrir={r.setPaso} />
            <h1 className="m-0 text-lg font-bold tracking-tight">{['¿Qué servicio necesitas?', '¿Qué día y a qué hora?', '¿Quién viene a la cita?', 'Revisa y confirma'][r.paso]}</h1>
            {r.paso === 0 && <PasoServicio cfg={cfg} r={r} />}
            {r.paso === 1 && <PasoHorario cfg={cfg} r={r} />}
            {r.paso === 2 && <PasoDatos r={r} />}
            {r.paso === 3 && <Confirmar cfg={cfg} r={r} />}
            <div className="flex flex-wrap justify-between gap-2 border-t border-border pt-4 *:max-xs:flex-1">
              <Button variant="outline" size="lg" onClick={r.volver} disabled={r.paso === 0 || r.enviando} className={cn(r.paso === 0 && 'invisible')}>
                <Icono n="arrow-left" /> Atrás
              </Button>
              {ultimo ? (
                <Button size="lg" onClick={() => void r.enviar()} disabled={r.enviando}>
                  {r.enviando ? <Spinner /> : <Icono n="calendar-check" />} Reservar cita
                </Button>
              ) : (
                <Button size="lg" onClick={r.seguir} disabled={!r.puede}>
                  Continuar <Icono n="arrow-right" />
                </Button>
              )}
            </div>
          </section>
        )}
    </PaginaValidacion>
  );
}
