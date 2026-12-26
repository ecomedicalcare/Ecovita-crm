import { memo, useCallback } from 'react';
import type { ActividadPerfil } from '@ecovita/shared';
import { Insignia } from '@/components/ecognia/Insignias';
import { Apilado, CajaGrafica, ListaBarras, TarjetaCifra, nf, usePaleta } from '@/kit';
import { GraficaBarras } from '@/kit/graficas';
import { Caja, DOS } from '../piezas';
import { fechaHora } from '../formato';

/**
 * «Rendimiento» (últimos 30 días): totales con su cambio frente a los 30 días anteriores, acciones por día y por hora
 * (barras 2D · 3D con burbuja, regla de Carlos del 28-nov-2026), módulos más usados y la producción clínica.
 */
const etiquetaModulo = (m: string) => m.charAt(0).toUpperCase() + m.slice(1).replace(/[_-]/g, ' ');
const diaCorto = (d: string) => new Intl.DateTimeFormat('es-DO', { day: '2-digit', month: 'short', timeZone: 'UTC' }).format(new Date(`${d}T12:00:00Z`));
const horaTxt = (h: number) => `${((h + 11) % 12) + 1}:00 ${h < 12 ? 'a. m.' : 'p. m.'}`;

const PorDia = memo(function PorDia({ a, color }: { a: ActividadPerfil; color: string }) {
  const cfg = useCallback(() => ({ type: 'bar', data: { labels: a.serie.map((x, i) => (i === a.serie.length - 1 ? 'Hoy' : diaCorto(x.d))),
    datasets: [{ label: 'Acciones', data: a.serie.map((x) => x.n), backgroundColor: color }] } }), [a, color]);
  return <GraficaBarras cfg={cfg} clave="perfil:dias" etiqueta={`Acciones por día en los últimos 30 días: ${nf(a.acciones)} en total`} etiquetaPico="Día pico" />;
});

const PorHora = memo(function PorHora({ a, color }: { a: ActividadPerfil; color: string }) {
  const cfg = useCallback(() => ({ type: 'bar', data: { labels: a.horas.map((_, h) => horaTxt(h)),
    datasets: [{ label: 'Acciones', data: a.horas, backgroundColor: color }] } }), [a, color]);
  return <GraficaBarras cfg={cfg} clave="perfil:horas" etiqueta="Acciones por hora del día, últimos 30 días" etiquetaPico="Hora pico" />;
});

export function Rendimiento({ a }: { a: ActividadPerfil }) {
  const pal = usePaleta();
  const cambio = a.prev > 0 ? Math.round(((a.acciones - a.prev) / a.prev) * 100) : null;
  const produccion: [string, string, number | null, number | null][] = [
    ['scroll-text', 'Certificados', a.certs, a.certs30],
    ['notebook-pen', 'Notas de evolución', a.notas, a.notas30],
    ['calendar-plus', 'Citas agendadas', null, a.citas30],
  ];
  const conProduccion = produccion.filter(([, , t, m]) => t !== null || m !== null);

  return (
    <Apilado>
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Tus cifras de 30 días">
        <TarjetaCifra c={{ icono: 'activity', etiqueta: 'Acciones en 30 días', valor: nf(a.acciones), nota: cambio === null ? 'Sin datos del mes anterior' : 'frente a los 30 días anteriores',
          cambio: cambio === null ? undefined : { texto: `${cambio > 0 ? '+' : ''}${cambio} %`, tono: cambio > 0 ? 'sube' : cambio < 0 ? 'baja' : 'neutro' },
          grafico: { tipo: 'barras', v: a.serie.slice(-12).map((x) => x.n) } }} />
        <TarjetaCifra c={{ icono: 'calendar-days', etiqueta: 'Días activos', valor: nf(a.diasActivos), nota: `Promedio de ${nf(a.prom)} acciones por día activo`,
          grafico: { tipo: 'medidor', valor: a.diasActivos, total: 30 } }} />
        <TarjetaCifra c={{ icono: 'flame', etiqueta: 'Racha', valor: nf(a.racha), nota: 'Días seguidos con actividad' }} />
        <TarjetaCifra c={{ icono: 'clock', etiqueta: 'Hoy', valor: nf(a.hoy), nota: `Última acción: ${fechaHora(a.ultima)}` }} />
      </section>

      <Caja icono="chart-column" titulo="Actividad diaria" ayuda="Últimos 30 días">
        <CajaGrafica vacia={!a.acciones} textoVacio="Sin actividad en los últimos 30 días"><PorDia a={a} color={pal.series[0]!} /></CajaGrafica>
      </Caja>

      <div className={DOS}>
        <Caja icono="layout-grid" titulo="Módulos más usados" ayuda="Últimos 30 días">
          <ListaBarras etiqueta="Módulos más usados en 30 días" vacio="Sin actividad en los últimos 30 días."
            filas={a.modulos.map((m) => ({ clave: m.m, etiqueta: etiquetaModulo(m.m), n: m.n, texto: nf(m.n) }))} />
        </Caja>
        <Caja icono="sun-moon" titulo="Horas del día" extra={a.horaPico !== null && <Insignia tono="info">Pico: {horaTxt(a.horaPico)}</Insignia>}>
          <CajaGrafica vacia={!a.horas.some(Boolean)} textoVacio="Sin actividad en los últimos 30 días"><PorHora a={a} color={pal.series[1] ?? pal.series[0]!} /></CajaGrafica>
        </Caja>
      </div>

      {conProduccion.length > 0 && (
        <Caja icono="stethoscope" titulo="Producción clínica" ayuda="Últimos 30 días">
          <div className="grid gap-4 sm:grid-cols-3">
            {conProduccion.map(([ico, t, total, mes]) => (
              <TarjetaCifra key={t} c={{ icono: ico, etiqueta: t, valor: nf(mes ?? 0), nota: total !== null ? `${nf(total)} en total` : 'en 30 días' }} />
            ))}
          </div>
        </Caja>
      )}
    </Apilado>
  );
}
