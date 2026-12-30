import { useSearchParams } from 'react-router-dom';
import { HORA_OCUPADA } from '@ecovita/shared';
import { Icono, Boton } from '@/kit';
import { Spinner } from '@/components/ui/spinner';
import { Aviso, Pares } from '@/components/ecognia/Bloques';
import { diaLargo } from '../fechas';
import { CambiarIdioma } from '../CambiarIdioma';
import { hora, t, useIdioma } from '../idioma';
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
  useIdioma(); // al cambiar de idioma se vuelve a pintar toda la página
  const m = useMiCita(q.get('c') ?? '');
  const c = m.cita.datos;
  const k = c?.clinica;
  const centro: CentroPublico | null = k
    ? {
        nombre: k.nombre || t('Su cita'),
        logo: k.logo,
        logoOscuro: k.logoOscuro,
        telefono: k.telefono,
        whatsapp: k.whatsapp,
        direccion: k.direccion,
      }
    : null;
  const tel = k?.telefono ? ` ${t('Teléfono')}: ${k.telefono}.` : '';
  return (
    <PaginaValidacion titulo={`${t('Mi cita')} · ${k?.nombre || 'Ecognia'}`} centro={centro} sub={t('Su cita')} provista={t('Citas de')}>
      {!q.get('c') ? (
        <ErrorValidacion
          titulo={t('Falta el enlace de su cita')}
          mensaje={t('Abra el botón «Cambiar o cancelar mi cita» del correo que le enviamos.')}
          ayuda={t('Si no lo encuentra, llame a la clínica.')}
        />
      ) : m.cita.error ? (
        <ErrorValidacion
          titulo={t('No se pudo abrir su cita')}
          mensaje={t(m.cita.error)}
          ayuda={t('Revise que el enlace esté completo o llame a la clínica.')}
        />
      ) : !c ? (
        <CargandoValidacion texto={t('Cargando su cita…')} />
      ) : (
        <section className={cn(VIDRIO, 'grid gap-6 p-6 max-sm:p-4')}>
          {m.hecho && (
            <Aviso tono="ok" titulo={t(m.hecho.estado === 'cancelada' ? 'Cita cancelada' : 'Cita cambiada')}>
              {t('La clínica ya recibió el aviso.')}
            </Aviso>
          )}
          <div className="flex min-w-0 flex-wrap items-start justify-between gap-4">
          <div className="grid min-w-0 flex-1 basis-56 gap-2">
            <h1 className="m-0 text-lg font-bold tracking-tight">{c.nombre ? t('Hola, {nombre}', { nombre: c.nombre }) : t('Su cita')}</h1>
            <p className="m-0 text-sm text-muted-foreground">
              {t('Cita número')} <b className="text-foreground tabular-nums">#{c.id}</b>
              {k?.nombre ? ` ${t('en')} ${k.nombre}` : ''}.
            </p>
          </div>
          <CambiarIdioma />
          </div>
          <Pares
            items={[
              { clave: t('Servicio'), valor: c.servicio || '—', fuerte: true },
              { clave: t('Día'), valor: diaLargo(c.fecha) },
              { clave: t('Hora'), valor: c.hora === '00:00' ? t('Por confirmar') : hora(c.hora) },
              { clave: t('Estado'), valor: t(ESTADO[c.estado] ?? c.estado) },
            ]}
          />
          {!c.editable && !m.hecho && (
            <Aviso tono={c.estado === 'cancelada' ? 'peligro' : 'info'}>
              {t(c.motivo)}
              {tel}
            </Aviso>
          )}

          {c.editable && m.modo === 'ver' && (
            <div className={PIE}>
              <Boton variante="ghost" tamano="lg" className="h-12" onClick={() => m.abrir('cancelar')}>
                <Icono n="calendar-x" /> {t('Cancelar cita')}
              </Boton>
              <Boton variante="primary" tamano="lg" className="h-12" onClick={() => m.abrir('cambiar')}>
                <Icono n="calendar-clock" /> {t('Cambiar día u hora')}
              </Boton>
            </div>
          )}

          {c.editable && m.modo === 'cambiar' && (
            <>
              <h2 className="m-0 text-base font-semibold">{t('¿Qué día y a qué hora le queda mejor?')}</h2>
              <NuevoHorario cita={c} m={m} />
              {m.aviso && (
                <Aviso tono="aviso" titulo={t(m.aviso === HORA_OCUPADA ? 'Hora ocupada' : 'No se pudo cambiar')}>
                  <span className="whitespace-pre-line">{t(m.aviso)}</span>
                </Aviso>
              )}
              <div className={PIE}>
                <Boton variante="ghost" tamano="lg" className="h-12" onClick={() => m.abrir('ver')} disabled={m.enviando}>
                  <Icono n="arrow-left" /> {t('Volver')}
                </Boton>
                <Boton variante="primary" tamano="lg" className="h-12" onClick={() => void m.enviar('cambiar')} disabled={!m.fecha || !m.hora || m.enviando}>
                  {m.enviando ? <Spinner /> : <Icono n="calendar-check" />} {t('Guardar nuevo horario')}
                </Boton>
              </div>
            </>
          )}

          {c.editable && m.modo === 'cancelar' && (
            <>
              <Aviso tono="peligro" titulo={t('¿Cancelar su cita?')}>
                {t('Se libera su horario para otro paciente. Si después quiere otra cita, puede reservarla de nuevo.')}
              </Aviso>
              {m.aviso && <Aviso tono="peligro">{t(m.aviso)}</Aviso>}
              <div className={PIE}>
                <Boton variante="ghost" tamano="lg" className="h-12" onClick={() => m.abrir('ver')} disabled={m.enviando}>
                  <Icono n="arrow-left" /> {t('No, volver')}
                </Boton>
                <Boton variante="danger" tamano="lg" className="h-12" onClick={() => void m.enviar('cancelar')} disabled={m.enviando}>
                  {m.enviando ? <Spinner /> : <Icono n="calendar-x" />} {t('Sí, cancelar cita')}
                </Boton>
              </div>
            </>
          )}
        </section>
      )}
    </PaginaValidacion>
  );
}
