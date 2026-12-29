import { useSearchParams } from 'react-router-dom';
import { HORA_OCUPADA } from '@ecovita/shared';
import { Icono } from '@/kit';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { Aviso, Pares } from '@/components/ecognia/Bloques';
import { fechaLegible, hora12 } from '@/components/ecognia/CamposTiempo';
import {
  CargandoValidacion,
  ErrorValidacion,
  PaginaValidacion,
  VIDRIO,
  type CentroPublico,
} from '@/components/ecognia/Validacion';
import { cn } from '@/lib/utils';
import { NuevoHorario } from './NuevoHorario';
import { useMiCita } from './useMiCita';

const ESTADO: Record<string, string> = {
  pendiente: 'Por confirmar',
  confirmada: 'Confirmada',
  cancelada: 'Cancelada',
  completada: 'Atendida',
  no_show: 'No asistió',
};
const PIE = 'flex flex-wrap justify-between gap-2 border-t border-border pt-4 *:max-xs:flex-1';

/**
 * /mi-cita?c=… (lim-3b, Carlos 10-dic-2026): con el enlace privado de su correo, el paciente ve su cita y puede cambiar
 * el día y la hora o cancelarla, sin sesión. Una hora ocupada por otra cita no se puede elegir: sale el aviso. Cabecera de
 * la clínica (empresa) y pie «con tecnología de Ecognia» (plataforma), como /reservar.
 */
export default function PaginaMiCita() {
  const [q] = useSearchParams();
  const m = useMiCita(q.get('c') ?? '');
  const c = m.cita.datos;
  const k = c?.clinica;
  const centro: CentroPublico | null = k
    ? {
        nombre: k.nombre || 'Su cita',
        logo: k.logo,
        logoOscuro: k.logoOscuro,
        telefono: k.telefono,
        whatsapp: k.whatsapp,
        direccion: k.direccion,
      }
    : null;
  const tel = k?.telefono ? ` Teléfono: ${k.telefono}.` : '';
  return (
    <PaginaValidacion titulo={`Mi cita · ${k?.nombre || 'Ecognia'}`} centro={centro} sub="Su cita" provista="Citas de">
      {!q.get('c') ? (
        <ErrorValidacion
          titulo="Falta el enlace de su cita"
          mensaje="Abra el botón «Cambiar o cancelar mi cita» del correo que le enviamos."
          ayuda="Si no lo encuentra, llame a la clínica."
        />
      ) : m.cita.error ? (
        <ErrorValidacion
          titulo="No se pudo abrir su cita"
          mensaje={m.cita.error}
          ayuda="Revise que el enlace esté completo o llame a la clínica."
        />
      ) : !c ? (
        <CargandoValidacion texto="Cargando su cita…" />
      ) : (
        <section className={cn(VIDRIO, 'grid gap-6 p-6 max-sm:p-4')}>
          {m.hecho && (
            <Aviso tono="ok" titulo={m.hecho.estado === 'cancelada' ? 'Cita cancelada' : 'Cita cambiada'}>
              La clínica ya recibió el aviso.
            </Aviso>
          )}
          <div className="grid gap-2">
            <h1 className="m-0 text-lg font-bold tracking-tight">{c.nombre ? `Hola, ${c.nombre}` : 'Su cita'}</h1>
            <p className="m-0 text-sm text-muted-foreground">
              Cita número <b className="text-foreground tabular-nums">#{c.id}</b>
              {k?.nombre ? ` en ${k.nombre}` : ''}.
            </p>
          </div>
          <Pares
            items={[
              { clave: 'Servicio', valor: c.servicio || '—', fuerte: true },
              { clave: 'Día', valor: fechaLegible(c.fecha) },
              { clave: 'Hora', valor: c.hora === '00:00' ? 'Por confirmar' : hora12(c.hora) },
              { clave: 'Estado', valor: ESTADO[c.estado] ?? c.estado },
            ]}
          />
          {!c.editable && !m.hecho && (
            <Aviso tono={c.estado === 'cancelada' ? 'peligro' : 'info'}>
              {c.motivo}
              {tel}
            </Aviso>
          )}

          {c.editable && m.modo === 'ver' && (
            <div className={PIE}>
              <Button variant="outline" size="lg" className="h-12" onClick={() => m.abrir('cancelar')}>
                <Icono n="calendar-x" /> Cancelar cita
              </Button>
              <Button size="lg" className="h-12" onClick={() => m.abrir('cambiar')}>
                <Icono n="calendar-clock" /> Cambiar día u hora
              </Button>
            </div>
          )}

          {c.editable && m.modo === 'cambiar' && (
            <>
              <h2 className="m-0 text-base font-semibold">¿Qué día y a qué hora le queda mejor?</h2>
              <NuevoHorario cita={c} m={m} />
              {m.aviso && (
                <Aviso tono="aviso" titulo={m.aviso === HORA_OCUPADA ? 'Hora ocupada' : 'No se pudo cambiar'}>
                  <span className="whitespace-pre-line">{m.aviso}</span>
                </Aviso>
              )}
              <div className={PIE}>
                <Button variant="outline" size="lg" className="h-12" onClick={() => m.abrir('ver')} disabled={m.enviando}>
                  <Icono n="arrow-left" /> Volver
                </Button>
                <Button size="lg" className="h-12" onClick={() => void m.enviar('cambiar')} disabled={!m.fecha || !m.hora || m.enviando}>
                  {m.enviando ? <Spinner /> : <Icono n="calendar-check" />} Guardar nuevo horario
                </Button>
              </div>
            </>
          )}

          {c.editable && m.modo === 'cancelar' && (
            <>
              <Aviso tono="peligro" titulo="¿Cancelar su cita?">
                Se libera su horario para otro paciente. Si después quiere otra cita, puede reservarla de nuevo.
              </Aviso>
              {m.aviso && <Aviso tono="peligro">{m.aviso}</Aviso>}
              <div className={PIE}>
                <Button variant="outline" size="lg" className="h-12" onClick={() => m.abrir('ver')} disabled={m.enviando}>
                  <Icono n="arrow-left" /> No, volver
                </Button>
                <Button variant="destructive" size="lg" className="h-12" onClick={() => void m.enviar('cancelar')} disabled={m.enviando}>
                  {m.enviando ? <Spinner /> : <Icono n="calendar-x" />} Sí, cancelar cita
                </Button>
              </div>
            </>
          )}
        </section>
      )}
    </PaginaValidacion>
  );
}
