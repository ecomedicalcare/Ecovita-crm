import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type { DatosFicha } from '@ecovita/shared';
import { Icono, hace } from '@/kit';
import { urlCrm } from '@/lib/crm';
import { Cabecera, VacioPv, fechaLocal, fechaPv, mesAnio } from './piezas';
import '@/kit/estilos/modulos/pacientes-ficha.css';

/**
 * «Línea de vida» (pac_render_tab_historial · RONDA 56): todo lo que pasó en el expediente. Cinta con los años y un punto
 * por evento (color por tipo), filtros por tipo y la lista agrupada por mes con el enlace a cada documento. Tocar un
 * punto de la cinta lleva a ese evento en la lista.
 */
const T: Record<string, [string, string, string]> = {
  cita: ['Citas', 'calendar-check', '#0891b2'], eval: ['Evaluaciones', 'stethoscope', '#0d9488'], nota: ['Notas', 'file-pen-line', '#059669'],
  cert: ['Certificados', 'scroll-text', '#4f46e5'], ind: ['Indicaciones', 'notebook-pen', '#d97706'], rec: ['Recetas', 'pill', '#db2777'],
  pacs: ['PACS Imágenes', 'microscope', '#2563eb'], doc: ['Documentos', 'file-signature', '#7c3aed'],
};
interface Ev { k: string; f: string; t: string; d: string; u: string }

function eventos(d: DatosFicha): Ev[] {
  const it: Ev[] = [];
  const add = (k: string, f: string | null, t: string, det: string, u = '') => f && !Number.isNaN(fechaLocal(f).getTime()) && it.push({ k, f, t, d: det, u });
  d.citas.filter((c) => c.estado === 'completada').forEach((c) => add('cita', c.fecha, 'Cita completada', c.estudio ?? '', `/agenda?cita=${c.id}`));
  d.evals.forEach((e) => add('eval', e.fecha, 'Evaluación médica', e.codigo, `/evaluacion_medica/${e.id}`));
  (d.notas ?? []).forEach((n) => add('nota', n.fecha, 'Nota de evolución', n.codigo, `/notas-evolucion/${n.id}`));
  d.certs.forEach((c) => add('cert', c.emision, 'Certificado emitido', c.numero, `/certificados/${c.id}`));
  d.recetas.forEach((r) => add('rec', r.emision, 'Receta (módulo anterior)', r.numero));
  (d.inds ?? []).forEach((i) => add(i.tipo === 'receta' ? 'rec' : 'ind', i.emision, i.tipo === 'receta' ? 'Receta médica' : 'Indicación médica', i.numero, `/${i.tipo === 'receta' ? 'recetas' : 'ordenes'}?modo=ver&id=${i.id}`));
  d.estudios.forEach((x) => add('pacs', x.solicitud, 'Estudio de imágenes', `${x.numero}${x.tipo ? ` · ${x.tipo}` : ''}`, `/pacs/${x.id}`));
  (d.docs ?? []).forEach((x) => add('doc', x.fecha, 'Documento firmado', x.tipo ?? ''));
  return it.sort((a, b) => fechaLocal(b.f).getTime() - fechaLocal(a.f).getTime());
}

export function LineaVida({ d }: { d: DatosFicha }) {
  const it = useMemo(() => eventos(d), [d]);
  const [filtro, setFiltro] = useState('');
  const [flash, setFlash] = useState(-1);
  const cab = <Cabecera ico="history" titulo="Línea de vida" sub="Todo lo que ha pasado en su expediente: toca un tipo para filtrar o un punto de la cinta para ir a esa fecha" />;
  if (!it.length) return <>{cab}<VacioPv ico="history" txt="Aún no hay actividad registrada para este paciente." /></>;
  const cnt: Record<string, number> = {};
  it.forEach((x) => (cnt[x.k] = (cnt[x.k] ?? 0) + 1));
  const t0 = fechaLocal(it[it.length - 1]!.f).getTime();
  const t1 = Math.max(Date.now(), fechaLocal(it[0]!.f).getTime());
  const rango = Math.max(1, t1 - t0);
  const pos = (t: number) => `${(((t - t0) / rango) * 100).toFixed(2)}%`;
  const anios: number[] = [];
  for (let y = new Date(t0).getFullYear(); y <= new Date(t1).getFullYear(); y++) anios.push(y);
  const ir = (n: number) => {
    setFiltro('');
    window.setTimeout(() => document.getElementById(`pvLf${n}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 30);
    setFlash(n);
    window.setTimeout(() => setFlash(-1), 1500);
  };
  let mes = '';
  return (
    <>
      {cab}
      <div className="pv-life">
        <div className="pv-life__chips" role="group" aria-label="Filtrar por tipo">
          <button type="button" className={filtro === '' ? 'is-on' : ''} aria-pressed={filtro === ''} onClick={() => setFiltro('')}><Icono n="layers" /> Todo <b>{it.length}</b></button>
          {Object.entries(T).filter(([k]) => cnt[k]).map(([k, [lbl, ic, c]]) => (
            <button key={k} type="button" className={filtro === k ? 'is-on' : ''} aria-pressed={filtro === k} style={{ ['--c' as string]: c }} onClick={() => setFiltro(filtro === k ? '' : k)}>
              <Icono n={ic} /> {lbl} <b>{cnt[k]}</b>
            </button>
          ))}
        </div>
        <div className="pv-life__cinta">
          <div className="pv-life__eje">
            {anios.map((y) => <span key={y} className="pv-life__anio" style={{ left: pos(Math.max(t0, new Date(y, 0, 1).getTime())) }}>{y}</span>)}
            {it.map((x, n) => (
              <button key={n} type="button" className={`pv-life__pt${filtro && filtro !== x.k ? ' is-off' : ''}`} style={{ left: pos(fechaLocal(x.f).getTime()), ['--c' as string]: T[x.k]![2] }}
                title={`${x.t} · ${fechaPv(x.f)}`} aria-label={`${x.t} del ${fechaPv(x.f)}`} onClick={() => ir(n)} />
            ))}
            <span className="pv-life__hoy" style={{ left: pos(Date.now()) }}>Hoy</span>
          </div>
        </div>
        <div className="pv-timeline pv-life__lista">
          {it.map((x, n) => {
            if (filtro && filtro !== x.k) return null;
            const [, ic, c] = T[x.k]!;
            const m = mesAnio(x.f);
            const cabMes = m !== mes ? <div className="pv-tl-mes">{m.charAt(0).toUpperCase() + m.slice(1)}</div> : null;
            mes = m;
            const cuerpo = (
              <>
                <span className="pv-tl__dot" style={{ ['--c' as string]: c }}><Icono n={ic} /></span>
                <div className="pv-tl__b"><div className="pv-tl__t">{x.t}</div>{x.d && <div className="pv-tl__d">{x.d}</div>}</div>
                <time className="pv-tl__f">{fechaPv(x.f)}<small>{hace(x.f)}</small></time>
                {x.u && <Icono n="chevron-right" className="pv-tl__go" />}
              </>
            );
            const cls = `pv-tl${x.u ? ' pv-tl--link' : ''}${flash === n ? ' is-flash' : ''}`;
            return (
              <div key={n} style={{ display: 'contents' }}>
                {cabMes}
                {x.u?.startsWith('/') ? <Link id={`pvLf${n}`} className={cls} to={x.u}>{cuerpo}</Link> : x.u ? <a id={`pvLf${n}`} className={cls} href={urlCrm(x.u) ?? x.u} target="_blank" rel="noopener">{cuerpo}</a> : <div id={`pvLf${n}`} className={cls}>{cuerpo}</div>}
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}
