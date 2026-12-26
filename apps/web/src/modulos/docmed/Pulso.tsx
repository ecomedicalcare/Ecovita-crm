import { memo, useCallback } from 'react';
import type { ResumenDocs, TipoDoc } from '@ecovita/shared';
import { CajaGrafica, Cargando, CeldaResumen, Icono, ListaBarras, Resumen, type Cifra, corta, nf } from '@/kit';
import { GraficaBarras } from '@/kit/graficas';
import { VIGENCIA } from './clases';

/**
 * Pulso de Recetas y Órdenes en el panel «Resumen» (plantilla de página, Carlos 9-dic-2026): documentos por día y tipo
 * de los últimos 30 días a lo ancho (barras apiladas con 2D · 3D y burbuja, §1i); debajo, la vigencia de los últimos
 * 120 días (filtra la lista) y lo que más se emite. Arriba de la página quedan solo las cifras clave.
 */
const docs = (n: number) => `${nf(n)} ${n === 1 ? 'documento' : 'documentos'}`;

const SerieDias = memo(function SerieDias({ r, ts }: { r: ResumenDocs; ts: TipoDoc[] }) {
  const cfg = useCallback(() => ({ type: 'bar', data: { labels: r.serie.labels.map(corta),
    datasets: ts.map((t) => ({ label: t.label, data: r.serie.series[t.clave] ?? [], backgroundColor: t.color })) },
    options: { scales: { x: { stacked: true }, y: { stacked: true } } } }), [r, ts]);
  return <GraficaBarras cfg={cfg} clave="docmed:serie" etiqueta="Documentos emitidos por día y tipo, últimos 30 días" formato={docs} etiquetaPico="Día pico" />;
});

export function PulsoDocs({ r, tipos, vigencia }: { r: ResumenDocs | undefined; tipos: TipoDoc[]; vigencia: (v: string) => void }) {
  if (!r) return <Resumen ocupado><Cargando /></Resumen>;
  const ts = tipos.filter((t) => r.serie.series[t.clave]);
  const hay = ts.some((t) => r.serie.series[t.clave]!.some(Boolean));
  const v = r.vigencia;
  return (
    <Resumen>
      <CeldaResumen titulo="Últimos 30 días" ancha>
        <CajaGrafica vacia={!hay} textoVacio="Sin documentos en los últimos 30 días"><SerieDias r={r} ts={ts} /></CajaGrafica>
      </CeldaResumen>
      <CeldaResumen titulo="Vigencia · últimos 120 días">
        <ListaBarras etiqueta="Documentos por vigencia" vacio="" filas={VIGENCIA.map(([k, l, c]) => ({ clave: k, etiqueta: l, n: v[k], texto: nf(v[k]), color: c,
          onClick: v[k] ? () => vigencia(k) : undefined }))} />
      </CeldaResumen>
      <CeldaResumen titulo="Este mes">
        <p className="m-0 flex items-center gap-2 text-sm text-muted-foreground [&>svg]:size-4"><Icono n="users" /> {nf(r.pacientes_mes)} paciente{r.pacientes_mes === 1 ? '' : 's'}
          {r.controlados_mes ? ` · ${nf(r.controlados_mes)} con medicamento controlado` : ''}</p>
        <ListaBarras etiqueta="Medicamentos más recetados" vacio="Todavía no hay recetas este mes." filas={r.top_meds.map((m) => ({ clave: m.n, etiqueta: m.n, n: m.c, texto: nf(m.c) }))} />
      </CeldaResumen>
    </Resumen>
  );
}

/** Cifras clave de la franja de arriba; «Vencen pronto» filtra la lista. */
export function cifrasDocs(r: ResumenDocs | undefined, vigencia: (v: string) => void): Cifra[] {
  const n = (x: number | undefined) => (x === undefined ? '—' : nf(x));
  const serie = r ? r.serie.labels.map((_, i) => Object.values(r.serie.series).reduce((a, s) => a + (s[i] ?? 0), 0)) : undefined;
  return [
    { icono: 'file-text', etiqueta: 'Emitidos este mes', valor: n(r?.mes), serie },
    { icono: 'calendar-days', etiqueta: 'Hoy', valor: n(r?.hoy) },
    { icono: 'calendar-range', etiqueta: '7 días', valor: n(r?.semana) },
    { icono: 'hourglass', etiqueta: 'Vencen pronto', valor: n(r?.vigencia.pronto), onClick: () => vigencia('pronto') },
  ];
}
