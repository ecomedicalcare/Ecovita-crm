import type { StatsPacientes } from '@ecovita/shared';
import { Contador, Icono, hace, money, nf } from '@/kit';
import { enCrm } from './api';

/**
 * Pulso (pacientes.php › 1 · pm-pulse): tres indicadores orgánicos.
 * Pacientes activos (número, «+N este mes», «N hoy», «mes pasado», curva suave del acumulado y último ingreso) ·
 * Salud de los expedientes (anillo de completitud, con HC, incompletos → filtro) · Requieren atención (alergias graves,
 * saldos, estudios por informar, certificados por vencer, sin HC; lo que tiene filtro lleva a él).
 */
interface Props {
  s: StatsPacientes | undefined;
  irChip: (chip: string) => void;
}

/** Curva Catmull-Rom → Bézier (como pmSparkline): orgánica, con área en degradado y punto que late al final. */
function Curva({ v }: { v: number[] }) {
  if (v.length < 2) return <svg className="eco-pac-spark" viewBox="0 0 220 56" aria-hidden="true" />;
  const W = 220, H = 56, n = v.length;
  const min = Math.min(...v), rango = Math.max(1, Math.max(...v) - min);
  const pts = v.map((x, i) => [i * (W / (n - 1)), H - 6 - ((x - min) / rango) * (H - 16)] as const);
  let d = `M${pts[0]![0].toFixed(1)} ${pts[0]![1].toFixed(1)}`;
  for (let i = 0; i < n - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i]!, p1 = pts[i]!, p2 = pts[i + 1]!, p3 = pts[i + 2] ?? p2;
    d += ` C${(p1[0] + (p2[0] - p0[0]) / 6).toFixed(1)} ${(p1[1] + (p2[1] - p0[1]) / 6).toFixed(1)} ${(p2[0] - (p3[0] - p1[0]) / 6).toFixed(1)} ${(p2[1] - (p3[1] - p1[1]) / 6).toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  const [lx, ly] = pts[n - 1]!;
  return (
    <svg className="eco-pac-spark" viewBox="0 0 220 56" preserveAspectRatio="none" aria-hidden="true">
      <defs><linearGradient id="ecoPacSpG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--ck-acc)" stopOpacity=".32" /><stop offset="1" stopColor="var(--ck-acc)" stopOpacity="0" /></linearGradient></defs>
      <path className="eco-pac-spark__area" d={`${d} L${W} ${H} L0 ${H} Z`} fill="url(#ecoPacSpG)" />
      <path className="eco-pac-spark__line" pathLength={1} d={d} />
      <circle className="eco-pac-spark__ping" cx={lx} cy={ly} r="3" />
      <circle className="eco-pac-spark__dot" cx={lx} cy={ly} r="3.4" />
    </svg>
  );
}

export function Pulso({ s, irChip }: Props) {
  if (!s) return <div className="eco-pac-pulso" aria-busy="true">{[0, 1, 2].map((i) => <article key={i} className="eco-pac-blob is-cargando" />)}</div>;
  const a = s.atencion;
  const care: [string, string, string, string, string][] = [];
  if (a.alergiasCriticas) care.push(['danger', 'siren', `${nf(a.alergiasCriticas)} con alergia grave`, 'Revisar antes de indicar tratamientos', '']);
  if (a.saldoN) care.push(['danger', 'wallet', `${nf(a.saldoN)} con saldo pendiente`, `${money(a.saldoMonto)} por cobrar`, 'saldo']);
  if (a.estudiosN) care.push(['warn', 'microscope', `${nf(a.estudiosN)} con estudio por informar`, 'Solicitados o en proceso', 'estudio']);
  if (a.certPorVencer) care.push(['warn', 'scroll-text', `${nf(a.certPorVencer)} certificado${a.certPorVencer === 1 ? '' : 's'} por vencer`, 'En los próximos 15 días', '']);
  if (s.sinHc) care.push(['info', 'clipboard-x', `${nf(s.sinHc)} sin historia clínica`, 'Aún no tienen expediente clínico', 'sin_hc']);
  return (
    <div className="eco-pac-pulso">
      <article className="eco-pac-blob eco-pac-blob--main">
        <i className="eco-pac-blob__shape" aria-hidden="true" />
        <span className="eco-pac-blob__lbl">Pacientes activos</span>
        <b className="eco-pac-big"><Contador valor={s.activos} /></b>
        <div className="eco-pac-delta">
          <span className={`eco-pac-pill ${s.nuevosMes > 0 ? 'is-up' : 'is-eq'}`}><Icono n={s.nuevosMes > 0 ? 'trending-up' : 'minus'} /> +{nf(s.nuevosMes)} este mes</span>
          {s.nuevosHoy > 0 && <span className="eco-pac-pill is-hoy"><Icono n="sparkles" /> {nf(s.nuevosHoy)} hoy</span>}
          <small>mes pasado: {nf(s.nuevosMesAnt)}</small>
        </div>
        <Curva v={s.serie.acumulado} />
        <span className="eco-pac-ult">
          {s.ultimo ? <><Icono n="user-round-plus" /> Último ingreso: <a href={enCrm.expediente(s.ultimo.id)} target="_blank" rel="noopener">{s.ultimo.nombre}</a> · {hace(s.ultimo.alta)}</> : 'Aún no hay pacientes'}
        </span>
      </article>

      <article className="eco-pac-blob eco-pac-blob--ring">
        <i className="eco-pac-blob__shape" aria-hidden="true" />
        <span className="eco-pac-blob__lbl">Salud de los expedientes</span>
        <div className="eco-pac-ringwrap">
          <div className="eco-pac-ring" style={{ ['--p' as string]: s.compProm }} role="img" aria-label={`Completitud promedio ${s.compProm}%`}>
            <b>{s.compProm}%</b><small>completo</small>
          </div>
          <ul className="eco-pac-mini">
            <li>
              <span className="eco-pac-mini__k">Con historia clínica</span><span className="eco-pac-mini__v">{nf(s.conHc)} de {nf(s.activos)} · {s.pctHc}%</span>
              <span className="eco-pac-hcbar"><i style={{ width: `${s.pctHc}%` }} /></span>
            </li>
            <li>
              <button type="button" className="eco-pac-mini__btn" onClick={() => irChip('incompletos')}>
                <span className="eco-pac-mini__k">Expedientes incompletos</span><span className="eco-pac-mini__v">{nf(s.incompletos)}</span><Icono n="arrow-right" />
              </button>
            </li>
          </ul>
        </div>
      </article>

      <article className="eco-pac-blob eco-pac-blob--care">
        <i className="eco-pac-blob__shape" aria-hidden="true" />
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
