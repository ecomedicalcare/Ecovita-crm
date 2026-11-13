import type { StatsPacientes } from '@ecovita/shared';
import { Contador, Icono, money, nf, hace } from '@/kit';

/**
 * Pulso (pacientes.php › 1): pacientes activos con la diferencia contra el mes pasado, la curva del acumulado y el último
 * ingreso; salud de los expedientes (anillo de completitud promedio, con HC, incompletos); y «Requieren atención»
 * (alergias graves, saldos, estudios por informar, certificados por vencer, sin historia clínica). Lo que tiene filtro
 * lleva a él.
 */
interface Props {
  s: StatsPacientes | undefined;
  irChip: (chip: string) => void;
}

function Spark({ v }: { v: number[] }) {
  if (v.length < 2) return null;
  const max = Math.max(...v);
  const min = Math.min(...v);
  const y = (n: number) => 50 - ((n - min) / Math.max(1, max - min)) * 44;
  const pts = v.map((n, i) => `${((i / (v.length - 1)) * 220).toFixed(1)},${y(n).toFixed(1)}`);
  return (
    <svg className="eco-pac-spark" viewBox="0 0 220 56" preserveAspectRatio="none" aria-hidden="true">
      <polygon points={`0,56 ${pts.join(' ')} 220,56`} />
      <polyline points={pts.join(' ')} />
    </svg>
  );
}

export function Pulso({ s, irChip }: Props) {
  if (!s) return <div className="eco-esqueleto" aria-busy="true"><i /><i /></div>;
  const d = s.nuevosMes - s.nuevosMesAnt;
  const a = s.atencion;
  const care: [string, string, string, string, string][] = [];
  if (a.alergiasCriticas) care.push(['danger', 'siren', `${nf(a.alergiasCriticas)} con alergia grave`, 'Revisar antes de indicar tratamientos', '']);
  if (a.saldoN) care.push(['danger', 'wallet', `${nf(a.saldoN)} con saldo pendiente`, `${money(a.saldoMonto)} por cobrar`, 'saldo']);
  if (a.estudiosN) care.push(['warn', 'microscope', `${nf(a.estudiosN)} con estudio por informar`, 'Solicitados o en proceso', 'estudio']);
  if (a.certPorVencer) care.push(['warn', 'scroll-text', `${nf(a.certPorVencer)} certificado${a.certPorVencer === 1 ? '' : 's'} por vencer`, 'En los próximos 15 días', '']);
  if (s.sinHc) care.push(['info', 'clipboard-x', `${nf(s.sinHc)} sin historia clínica`, 'Aún no tienen expediente clínico', 'sin_hc']);
  return (
    <div className="eco-pac-pulso">
      <article className="ck-card eco-pac-blob eco-pac-blob--main">
        <span className="eco-pac-blob__lbl">Pacientes activos</span>
        <b className="eco-pac-big"><Contador valor={s.activos} /></b>
        <span className={`eco-pac-delta${d > 0 ? ' is-up' : d < 0 ? ' is-down' : ''}`}>
          {s.nuevosMes ? `+${nf(s.nuevosMes)} este mes` : 'Sin altas este mes'}{s.nuevosMesAnt || s.nuevosMes ? ` · ${d >= 0 ? '+' : ''}${nf(d)} vs. mes pasado` : ''}
        </span>
        <Spark v={s.serie.acumulado} />
        <span className="eco-pac-ult">{s.ultimo ? <>Último ingreso: <b>{s.ultimo.nombre}</b> · {hace(s.ultimo.alta)}</> : 'Aún no hay pacientes'}</span>
      </article>

      <article className="ck-card eco-pac-blob">
        <span className="eco-pac-blob__lbl">Salud de los expedientes</span>
        <div className="eco-pac-ringwrap">
          <div className="eco-pac-ring" style={{ ['--p' as string]: s.compProm }} role="img" aria-label={`Completitud promedio ${s.compProm}%`}>
            <b>{s.compProm}%</b><small>completo</small>
          </div>
          <ul className="eco-pac-mini">
            <li>
              <span>Con historia clínica</span><b>{nf(s.conHc)} de {nf(s.activos)} · {s.pctHc}%</b>
              <span className="eco-pac-bar"><i style={{ width: `${s.pctHc}%` }} /></span>
            </li>
            <li>
              <button type="button" onClick={() => irChip('incompletos')}>
                <span>Expedientes incompletos</span><b>{nf(s.incompletos)}</b><Icono n="arrow-right" />
              </button>
            </li>
          </ul>
        </div>
      </article>

      <article className="ck-card eco-pac-blob">
        <span className="eco-pac-blob__lbl">Requieren atención</span>
        <ul className="eco-pac-care">
          {care.length ? care.map(([t, i, txt, sub, chip]) => {
            const dentro = <><span className="eco-pac-care__ico"><Icono n={i} /></span><span className="eco-pac-care__t"><b>{txt}</b><small>{sub}</small></span>{chip && <Icono n="arrow-right" />}</>;
            return <li key={txt} className={`is-${t}`}>{chip ? <button type="button" onClick={() => irChip(chip)}>{dentro}</button> : <div>{dentro}</div>}</li>;
          }) : (
            <li className="is-ok"><div><span className="eco-pac-care__ico"><Icono n="circle-check" /></span><span className="eco-pac-care__t"><b>Todo al día</b><small>No hay pendientes que requieran atención.</small></span></div></li>
          )}
        </ul>
      </article>
    </div>
  );
}
