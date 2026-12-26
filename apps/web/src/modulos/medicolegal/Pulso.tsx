import type { StatsDl } from '@ecovita/shared';
import { Cargando, CeldaResumen, ListaBarras, Resumen, type Cifra, nf } from '@/kit';
import { COLOR_ESTADO } from './clases';
import { fDur, hace } from './util';

/**
 * Pulso de Médico-legales (plantilla de página, Carlos 9-dic-2026): arriba las cifras clave (firmados del mes con su
 * tendencia, por firmar, con procedimiento y lectura); en el panel «Resumen», los estados y los tipos, que filtran la lista.
 */
type Filtro = { estado?: string };
const ESTADOS: [keyof StatsDl['estados'], string, string][] = [['firmado', 'Firmados', COLOR_ESTADO.ok], ['pendiente', 'Por firmar', COLOR_ESTADO.pend],
  ['revocado', 'Revocados', COLOR_ESTADO.rev], ['anulado', 'Anulados', COLOR_ESTADO.anu]];

export function cifrasDl(s: StatsDl | undefined, filtrar: (c: Filtro) => void): Cifra[] {
  const k = s?.kpi, firm = s?.estados.firmado ?? 0, dif = (k?.mes ?? 0) - (k?.mes_ant_fecha ?? 0);
  const pct = Math.min(100, Math.round((100 * (k?.con_proc ?? 0)) / Math.max(1, firm)));
  return [
    { icono: 'pen-line', etiqueta: 'Firmados este mes', valor: s ? nf(k!.mes) : '—', serie: s?.spark,
      titulo: s && (k!.mes_ant_fecha || k!.mes) ? `${dif >= 0 ? '+' : ''}${dif} que el mes pasado a esta fecha` : undefined },
    { icono: 'hourglass', etiqueta: 'Por firmar', valor: s ? nf(s.estados.pendiente) : '—', onClick: () => filtrar({ estado: 'pendiente' }),
      titulo: s?.pend_viejo ? `El más viejo espera ${hace(s.pend_viejo).replace(/^hace /, '')}` : 'Nada esperando firma' },
    { icono: 'stethoscope', etiqueta: 'Con procedimiento', valor: s ? `${pct} %` : '—', titulo: s ? `${nf(k!.con_proc)} de ${nf(firm)} firmados llevan estudio` : undefined },
    { icono: 'book-open', etiqueta: 'Lectura promedio', valor: s?.lectura_prom ? fDur(s.lectura_prom) : '—',
      titulo: s?.lectura_n ? `Antes de firmar · ${s.lectura_n} en modo paciente (90 días)` : 'Aún nadie ha firmado en modo paciente' },
  ];
}

export function PulsoDl({ s, filtrar }: { s: StatsDl | undefined; filtrar: (c: Filtro) => void }) {
  if (!s) return <Resumen ocupado><Cargando /></Resumen>;
  return (
    <Resumen>
      <CeldaResumen titulo="Documentos por estado · 6 meses">
        <ListaBarras etiqueta="Documentos por estado" vacio="Sin documentos." filas={ESTADOS.map(([e, l, c]) => ({ clave: e, etiqueta: l, n: s.estados[e], texto: nf(s.estados[e]), color: c,
          onClick: s.estados[e] ? () => filtrar({ estado: e }) : undefined }))} />
      </CeldaResumen>
      <CeldaResumen titulo="Tipos más firmados">
        <ListaBarras etiqueta="Documentos por tipo" vacio="Sin documentos en el período." filas={s.por_tipo.slice(0, 6).map((t) => ({ clave: t.nombre, etiqueta: t.nombre, n: t.c, texto: nf(t.c) }))} />
      </CeldaResumen>
      <CeldaResumen titulo="Procedimientos más frecuentes">
        <ListaBarras etiqueta="Procedimientos" vacio="Ningún documento lleva estudio." filas={s.por_proc.slice(0, 6).map((t) => ({ clave: t.nombre, etiqueta: t.nombre, n: t.c, texto: nf(t.c) }))} />
      </CeldaResumen>
    </Resumen>
  );
}
