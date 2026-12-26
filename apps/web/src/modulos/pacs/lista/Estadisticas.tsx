import { useCallback } from 'react';
import { ESTADOS_PACS, ESTADO_PACS, MODALIDAD_PACS, type EstadisticasPacs } from '@ecovita/shared';
import { Boton, EstadoCarga, ListaBarras, Modal, nf, plural, usePaleta } from '@/kit';
import { GraficaBarras } from '@/kit/graficas';
import { SeccionPanel } from '@/components/ecognia/Bloques';
import { cn } from '@/lib/utils';
import { useConsulta } from '@/lib/consulta';
import * as api from '../api';
import { sigla } from '../comun/piezas';

/**
 * Estadísticas: totales, por estado, por modalidad, tendencia de 6 meses (2D · 3D) y por radiólogo. Decisión 6 de
 * Carlos: secciones separadas por una línea, sin cajas dentro del modal.
 */
/** Mismos colores de estado que el Resumen de la bandeja (Pulso.tsx). */
const COLOR_ESTADO: Partial<Record<string, string>> = { completado: 'var(--graf-serie-6)', entregado: 'var(--ck-muted)' };
const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

function Tendencia({ t }: { t: EstadisticasPacs['tendencia'] }) {
  const pal = usePaleta();
  const cfg = useCallback(() => ({ type: 'bar', data: { labels: t.map((x) => `${MES[Number(x.mes.slice(5)) - 1]} ${x.mes.slice(2, 4)}`),
    datasets: [{ label: 'Estudios', data: t.map((x) => x.n), backgroundColor: pal.acc }] } }), [t, pal]);
  if (t.every((x) => !x.n)) return <p className="m-0 text-sm text-muted-foreground">Sin estudios en los últimos 6 meses.</p>;
  return <GraficaBarras cfg={cfg} clave="px:tendencia" etiqueta="Estudios por mes, últimos 6 meses" />;
}

function Cifra({ etiqueta, valor, alerta }: { etiqueta: string; valor: string; alerta?: boolean }) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <dt className="text-xs text-muted-foreground">{etiqueta}</dt>
      <dd className={cn('m-0 text-2xl leading-none font-bold tabular-nums', alerta && 'text-destructive-texto')}>{valor}</dd>
    </div>
  );
}

export function Estadisticas({ abierto, onCerrar }: { abierto: boolean; onCerrar: () => void }) {
  const q = useConsulta(api.CLAVE_STATS, api.estadisticas, { activa: abierto });
  const d = q.datos;
  return (
    <Modal abierto={abierto} onCerrar={onCerrar} titulo="Estadísticas de PACS" subtitulo="Todos los estudios activos" icono="chart-column" tamano="xl"
      pie={<Boton variante="ghost" onClick={onCerrar}>Cerrar</Boton>}>
      <EstadoCarga q={{ cargando: !d && !q.error, error: q.error, recargar: q.recargar }} titulo="No se pudieron cargar las estadísticas">
        {d && <div className="grid gap-6">
          <dl className="m-0 grid grid-cols-2 gap-4 md:grid-cols-4">
            <Cifra etiqueta="Total de estudios" valor={nf(d.total)} />
            <Cifra etiqueta="Urgentes" valor={nf(d.urgentes)} alerta={d.urgentes > 0} />
            <Cifra etiqueta="Informes vencidos" valor={nf(d.vencidos)} alerta={d.vencidos > 0} />
            <Cifra etiqueta="Solicitud → informe" valor={`${nf(d.tiempo_promedio_dias)} d`} />
          </dl>
          <div className="grid gap-6 md:grid-cols-2">
            <SeccionPanel titulo="Por estado" icono="git-commit-horizontal">
              <ListaBarras etiqueta="Estudios por estado" vacio="Sin datos."
                filas={ESTADOS_PACS.filter((k) => d.por_estado[k]).map((k) => ({ clave: k, etiqueta: ESTADO_PACS[k].l, n: d.por_estado[k] ?? 0, texto: nf(d.por_estado[k] ?? 0), color: COLOR_ESTADO[k] ?? `var(--ck-${ESTADO_PACS[k].tono})` }))} />
            </SeccionPanel>
            <SeccionPanel titulo="Por modalidad" icono="scan" className="md:border-t-0 md:pt-0">
              <ListaBarras etiqueta="Estudios por modalidad" vacio="Sin datos."
                filas={d.por_modalidad.map((m) => ({ clave: m.modalidad, etiqueta: `${sigla(m.modalidad)} · ${MODALIDAD_PACS[m.modalidad]?.l ?? ''}`, n: m.n, texto: nf(m.n), color: MODALIDAD_PACS[m.modalidad]?.color }))} />
            </SeccionPanel>
          </div>
          <SeccionPanel titulo="Tendencia · últimos 6 meses" icono="trending-up"><Tendencia t={d.tendencia} /></SeccionPanel>
          <SeccionPanel titulo="Por radiólogo · informes firmados" icono="stethoscope">
            <ListaBarras etiqueta="Avance de informes firmados por radiólogo" vacio="Sin estudios asignados a un radiólogo."
              filas={d.por_medico.map((m) => { const pct = m.n ? Math.round((m.firmados / m.n) * 100) : 0; return {
                clave: m.nombre, etiqueta: m.nombre, n: pct, texto: `${pct} %`,
                extra: <small className="flex-none text-xs text-muted-foreground tabular-nums">{nf(m.firmados)} de {plural(m.n, 'estudio')}</small> }; })} />
          </SeccionPanel>
        </div>}
      </EstadoCarga>
    </Modal>
  );
}
