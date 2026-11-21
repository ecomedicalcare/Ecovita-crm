import type { AnteriorRs, PuntoTendRs } from '@ecovita/shared';
import { Icono, nf } from '@/kit';

/**
 * Tendencia del índice de salud por trimestre (M7, reporte-salud-3): los 8 trimestres que terminan en el filtro «hasta»
 * (o hoy), con el mismo filtro de empresa, sexo y edad. Una barra por trimestre (alto = índice, color = su nivel); sin
 * evaluados, o con menos del mínimo en el modo empresa, la barra queda vacía. Se lee también como tabla (lectores).
 */
export function TendenciaRs({ puntos }: { puntos: PuntoTendRs[] }) {
  const con = puntos.filter((p) => p.indice != null);
  if (con.length < 2) return <p className="ck-hint rs-tend__vacio"><Icono n="info" /> Hace falta al menos dos trimestres con evaluaciones para ver la tendencia{con.length ? ` (por ahora solo ${con[0]!.etiqueta}: ${nf(con[0]!.indice!)})` : ''}.</p>;
  const [a, b] = [con[con.length - 2]!, con[con.length - 1]!], dif = Math.round((b.indice! - a.indice!) * 10) / 10;
  return (
    <div className="ck-card rs-tend">
      <p className="rs-tend__res"><Delta v={dif} /> {dif === 0 ? 'Igual' : dif > 0 ? 'Mejoró' : 'Bajó'} de {a.etiqueta} a {b.etiqueta} <span className="ck-muted">({nf(a.indice!)} → <b>{nf(b.indice!)}</b>)</span></p>
      <ol className="rs-tend__barras" aria-label="Índice de salud por trimestre">
        {puntos.map((p, i) => (
          <li key={p.t} className={p.indice == null ? 'is-vacio' : ''} style={{ ['--v' as string]: p.indice ?? 0, ['--c' as string]: p.color ?? 'transparent', ['--i' as string]: i }}
            title={p.indice == null ? `${p.etiqueta}: sin datos` : `${p.etiqueta}: índice ${p.indice} · ${p.total} evaluado(s) · ${p.referidos}% referidos`}>
            <b>{p.indice == null ? '—' : nf(p.indice)}</b><i aria-hidden="true" /><span>{p.etiqueta}</span><small>{p.total ? `${nf(p.total)} ev.` : ''}</small>
          </li>))}
      </ol>
    </div>
  );
}

/** ▲/▼ con su valor; `bueno` dice si subir es bueno (el índice, sanos) o malo (referidos, sin tratamiento). */
export function Delta({ v, bueno = true, sufijo = '' }: { v: number; bueno?: boolean; sufijo?: string }) {
  const tono = v === 0 ? 'igual' : (v > 0) === bueno ? 'mejor' : 'peor';
  return <span className={`rs-delta rs-delta--${tono}`}><Icono n={v === 0 ? 'equal' : v > 0 ? 'trending-up' : 'trending-down'} />{v > 0 ? '+' : ''}{nf(v)}{sufijo}</span>;
}

/** Texto del período anterior para el pulso. */
export const txtAnterior = (a: AnteriorRs) => `vs. ${a.desde.split('-').reverse().join('/')} – ${a.hasta.split('-').reverse().join('/')}`;
