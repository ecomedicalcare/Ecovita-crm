import type { StatsPacientes } from '@ecovita/shared';
import { Link } from 'react-router-dom';
import { Cargando, CeldaResumen, Contador, hace, Icono, MiniSerie, money, nf, plural } from '@/kit';
import { Anillo, Barra } from '@/components/ecognia/Avance';
import { CajaIcono, Insignia } from '@/components/ecognia/Insignias';
import { SUAVE, type Tono } from '@/components/ecognia/tonos';
import { cn } from '@/lib/utils';
import { APAGADO, ENLACE, PENDIENTE, PENDIENTE_BOTON } from './clases';

/**
 * Indicadores del panel «Resumen»: pacientes activos (cifra, altas del mes, de hoy y del mes pasado, curva del acumulado
 * y último ingreso), salud de los expedientes (completitud, con historia clínica, incompletos → filtro) y lo que requiere
 * atención (alergias graves, saldos, estudios por informar, certificados por vencer, sin historia). Lo que tiene filtro
 * lleva a él. El orden del panel lo dan las clases `order-*`, junto con Analisis.
 */
interface Props {
  s: StatsPacientes | undefined;
  irChip: (chip: string) => void;
}

function pendientes({ atencion: a, sinHc }: StatsPacientes) {
  const p: { tono: Tono; icono: string; texto: string; detalle: string; chip?: string }[] = [];
  if (a.alergiasCriticas) p.push({ tono: 'peligro', icono: 'siren', texto: `${nf(a.alergiasCriticas)} con alergia grave`, detalle: 'Revisar antes de indicar tratamientos' });
  if (a.saldoN) p.push({ tono: 'peligro', icono: 'wallet', texto: `${nf(a.saldoN)} con saldo pendiente`, detalle: `${money(a.saldoMonto)} por cobrar`, chip: 'saldo' });
  if (a.estudiosN) p.push({ tono: 'aviso', icono: 'microscope', texto: `${nf(a.estudiosN)} con estudio por informar`, detalle: 'Solicitados o en proceso', chip: 'estudio' });
  if (a.certPorVencer) p.push({ tono: 'aviso', icono: 'scroll-text', texto: `${plural(a.certPorVencer, 'certificado')} por vencer`, detalle: 'En los próximos 15 días' });
  if (sinHc) p.push({ tono: 'info', icono: 'clipboard-x', texto: `${nf(sinHc)} sin historia clínica`, detalle: 'Aún no tienen expediente clínico', chip: 'sin_hc' });
  return p.length ? p : [{ tono: 'ok' as Tono, icono: 'circle-check', texto: 'Todo al día', detalle: 'No hay pendientes que requieran atención.' }];
}

export function Pulso({ s, irChip }: Props) {
  if (!s) return <>{['Pacientes activos', 'Salud de los expedientes', 'Requieren atención'].map((t) => <CeldaResumen key={t} titulo={t}><Cargando n={2} /></CeldaResumen>)}</>;
  return (
    <>
      <CeldaResumen titulo="Pacientes activos" clase="order-5 gap-2">
        <b className="text-4xl leading-none font-extrabold tracking-tight text-foreground tabular-nums"><Contador valor={s.activos} /></b>
        <div className="flex flex-wrap items-center gap-2">
          <Insignia tono={s.nuevosMes > 0 ? 'ok' : 'neutro'} icono={s.nuevosMes > 0 ? 'trending-up' : 'minus'}>+{nf(s.nuevosMes)} este mes</Insignia>
          {s.nuevosHoy > 0 && <Insignia tono="info" icono="sparkles">{nf(s.nuevosHoy)} hoy</Insignia>}
          <span className={APAGADO}>Mes pasado: {nf(s.nuevosMesAnt)}</span>
        </div>
        <MiniSerie v={s.serie.acumulado} punto={false} className="mt-auto h-16 w-full text-marca" />
        <span className={APAGADO}>
          {s.ultimo ? <>Último ingreso: <Link to={`/pacientes/${s.ultimo.id}`} className={cn(ENLACE, 'font-semibold text-foreground')}>{s.ultimo.nombre}</Link> · {hace(s.ultimo.alta)}</> : 'Aún no hay pacientes'}
        </span>
      </CeldaResumen>

      <CeldaResumen titulo="Salud de los expedientes" clase="order-2 gap-4">
        <div className="flex flex-1 flex-wrap items-center gap-4">
          <Anillo valor={s.compProm} etiqueta={`Completitud promedio: ${s.compProm} %`} clase="size-28 p-2.5">
            <span className="grid content-center justify-items-center rounded-full bg-card" aria-hidden="true"><b className="text-2xl leading-none font-extrabold tabular-nums">{s.compProm} %</b><small className={APAGADO}>completo</small></span>
          </Anillo>
          <div className="grid min-w-0 flex-1 basis-40 gap-4">
            <div className="grid gap-1">
              <span className={APAGADO}>Con historia clínica</span>
              <b className="text-sm tabular-nums">{nf(s.conHc)} de {nf(s.activos)} · {s.pctHc} %</b>
              <Barra valor={s.pctHc} />
            </div>
            <button type="button" className={cn(PENDIENTE_BOTON, 'border-border bg-transparent')} onClick={() => irChip('incompletos')}>
              <span className="grid min-w-0 flex-1"><span className={APAGADO}>Expedientes incompletos</span><b className="tabular-nums">{nf(s.incompletos)}</b></span><Icono n="arrow-right" />
            </button>
          </div>
        </div>
      </CeldaResumen>

      <CeldaResumen titulo="Requieren atención" clase="order-3 gap-2">
        <ul className="m-0 grid list-none gap-2 p-0">
          {pendientes(s).map(({ tono, icono, texto, detalle, chip }) => {
            const dentro = <><CajaIcono icono={icono} tono={tono} /><span className="grid min-w-0 flex-1"><b className="font-semibold">{texto}</b><span className={APAGADO}>{detalle}</span></span>{chip && <Icono n="arrow-right" />}</>;
            return <li key={texto}>{chip ? <button type="button" className={cn(PENDIENTE_BOTON, SUAVE[tono])} onClick={() => irChip(chip)}>{dentro}</button> : <div className={cn(PENDIENTE, SUAVE[tono])}>{dentro}</div>}</li>;
          })}
        </ul>
      </CeldaResumen>
    </>
  );
}
