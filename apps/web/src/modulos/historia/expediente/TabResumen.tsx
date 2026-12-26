import { useCallback } from 'react';
import type { ExpedienteHc } from '@ecovita/shared';
import { Boton, Codigo, Icono, Vacio, corta, fecha } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { CAJA, ITEM, LISTA, TITULO_CAJA, VACIO_CAJA } from '../clases';
import { CabezaPane, fechaLarga, hora } from '../util';
import { GraficaLinea } from './Grafica';
import { Linea } from './Linea';
import { NARANJA_CLARO, ROJO, TURQUESA } from '../colores';

/**
 * Resumen: evolución del paciente (últimas 8 consultas en línea de tiempo) y, al lado, lista de problemas, medicación
 * activa, tendencia de presión y peso, y las próximas citas.
 */
interface Props {
  d: ExpedienteHc;
  hoy: string;
  nueva: () => void;
  a: { editar: (id: number) => void; ver: (id: number) => void; comparar: (id: number) => void; todas: () => void };
}

export function TabResumen({ d, hoy, nueva, a }: Props) {
  const cons = d.consultas;
  const act = d.tratamientos.filter((t) => t.activo);
  const prob = [...d.problemas].sort((x, y) => y.veces - x.veces || String(y.ultima).localeCompare(String(x.ultima)));
  // fcu-5: todas las tomas firmadas (consultas, notas, evaluaciones y certificados); sin la serie, las consultas cerradas
  const conSv: { fecha: string; ps: number | null; pd: number | null; peso: number | null }[] = d.serie_signos
    ? d.serie_signos.map((s) => ({ fecha: s.fecha, ps: s.sistolica, pd: s.diastolica, peso: s.peso }))
    : cons.filter((c) => c.signos && c.estado === 'cerrada').reverse().map((c) => ({ fecha: c.fecha_consulta, ps: c.signos!.presion_sistolica, pd: c.signos!.presion_diastolica, peso: c.signos!.peso }));
  const prox = (d.documentos.citas ?? []).filter((c) => String(c.fecha) >= hoy && !['cancelada', 'no_show'].includes(String(c.estado)))
    .sort((x, y) => String(x.fecha).localeCompare(String(y.fecha)));
  const cfg = useCallback((tc: string) => ({
    type: 'line' as const,
    data: {
      labels: conSv.map((c) => corta(c.fecha)),
      datasets: [
        { label: 'Sistólica', data: conSv.map((c) => c.ps), borderColor: ROJO, backgroundColor: ROJO, tension: 0.35, pointRadius: 3, yAxisID: 'y' },
        { label: 'Diastólica', data: conSv.map((c) => c.pd), borderColor: NARANJA_CLARO, backgroundColor: NARANJA_CLARO, tension: 0.35, pointRadius: 3, yAxisID: 'y' },
        { label: 'Peso (kg)', data: conSv.map((c) => c.peso), borderColor: TURQUESA, backgroundColor: TURQUESA, borderDash: [5, 4], tension: 0.35, pointRadius: 3, yAxisID: 'y2' },
      ],
    },
    options: {
      plugins: { legend: { labels: { color: tc, boxWidth: 10, font: { size: 10 } } } },
      scales: {
        x: { ticks: { color: tc, font: { size: 10 } }, grid: { display: false } }, y: { ticks: { color: tc, font: { size: 10 } } },
        y2: { position: 'right' as const, ticks: { color: tc, font: { size: 10 } }, grid: { display: false } },
      },
    },
  }), [d]); // eslint-disable-line react-hooks/exhaustive-deps
  const mini = (b: React.ReactNode, sm: string, k: string | number) => (
    <li key={k} className={ITEM}><b className="block text-sm">{b}</b><small className="text-xs text-muted-foreground">{sm}</small></li>
  );
  return (
    <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-hc-resumen">
      <div className="min-w-0">
        <CabezaPane ico="git-commit-vertical" titulo="Evolución del paciente"
          sub={cons.length ? `${cons.length} consulta${cons.length === 1 ? '' : 's'} · de la más reciente a la primera, con lo que cambió en cada visita` : 'Aquí se irá construyendo la historia con cada consulta'} />
        <div className="hc-hilo relative">
          {cons.length ? <Linea d={d} max={8} a={a} />
            : <Vacio icono="stethoscope" titulo="Todavía no hay consultas" detalle="Registra la primera consulta: motivo, signos, diagnóstico y plan. Cada consulta nueva se suma a esta línea de tiempo."
              extra={d.puede.consultar && <Boton variante="primary" icono="plus" onClick={nueva}>Registrar la primera consulta</Boton>} />}
        </div>
        {cons.length > 8 && <Boton variante="ghost" icono="list" className="mt-2 ml-14 max-md:ml-0" onClick={a.todas}>Ver las {cons.length} consultas</Boton>}
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:sticky xl:top-24 xl:flex xl:flex-col">
        <section className={CAJA}>
          <h4 className={TITULO_CAJA}><Icono n="list-checks" /> Lista de problemas</h4>
          {prob.length ? (
            <ul className={LISTA}>
              {prob.slice(0, 8).map((x) => (
                <li key={`${x.cie10}${x.nombre}`} className="flex min-w-0 items-center gap-2">
                  <Codigo>{x.cie10 || '—'}</Codigo>
                  <div className="min-w-0 flex-1"><b className="block text-sm leading-snug">{x.nombre}</b><small className="text-xs text-muted-foreground">{x.veces > 1 ? `${x.veces} consultas · ` : ''}desde {fecha(x.primera)}</small></div>
                  {x.tipo === 'definitivo' && <Insignia tono="ok" icono="check">Definitivo</Insignia>}
                </li>
              ))}
            </ul>
          ) : <p className={VACIO_CAJA}>Sin diagnósticos todavía.</p>}
        </section>
        <section className={CAJA}>
          <h4 className={TITULO_CAJA}><Icono n="pill" /> Medicación activa</h4>
          {act.length ? (
            <ul className={LISTA}>{act.map((t) => mini(t.medicamento, [t.dosis, t.frecuencia, t.duracion].filter(Boolean).join(' · '), t.id))}</ul>
          ) : <p className={VACIO_CAJA}>{d.hc.no_aplica.includes('tratamientos') ? 'Sin medicación habitual.' : 'No hay medicamentos activos.'}</p>}
        </section>
        <section className={CAJA}>
          <h4 className={TITULO_CAJA}><Icono n="chart-line" /> Tendencia · presión y peso</h4>
          {conSv.length >= 2 ? <div className="relative h-48"><GraficaLinea cfg={cfg} etiqueta="Presión arterial y peso en cada toma" /></div>
            : <p className={VACIO_CAJA}>{conSv.length ? 'Con la próxima toma de signos verás la tendencia.' : 'Sin signos vitales registrados.'}</p>}
        </section>
        {prox.length > 0 && (
          <section className={CAJA}>
            <h4 className={TITULO_CAJA}><Icono n="calendar-heart" /> Próximas citas</h4>
            <ul className={LISTA}>
              {prox.slice(0, 3).map((c) => mini(`${fechaLarga(String(c.fecha))} · ${hora(String(c.fecha))}`, `${String(c.estudio || 'Cita')}${c.medico ? ` · ${String(c.medico)}` : ''}`, String(c.id)))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
