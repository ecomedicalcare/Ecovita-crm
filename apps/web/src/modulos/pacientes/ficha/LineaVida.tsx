import { useMemo, useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import type { DatosFicha } from '@ecovita/shared';
import { Icono, hace } from '@/kit';
import { Cabecera, VacioPv, fechaLocal, fechaPv, mesAnio } from './piezas';
import { Chip } from '@/components/ecognia/Chips';
import { cn } from '@/lib/utils';
import { FOCO } from '../clases';

/**
 * «Línea de vida» : todo lo que pasó en el expediente. Cinta con los años y un punto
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
  const c = (v: string) => ({ ['--c' as string]: v }) as CSSProperties;
  return (
    <>
      {cab}
      <div role="group" aria-label="Filtrar por tipo" className="mb-3.5 flex flex-wrap gap-2">
        <Chip icono="layers" contador={it.length} seleccionado={filtro === ''} onClick={() => setFiltro('')}>Todo</Chip>
        {Object.entries(T).filter(([k]) => cnt[k]).map(([k, [lbl, ic, col]]) => (
          <Chip key={k} color={col} icono={ic} contador={cnt[k]} seleccionado={filtro === k} onClick={() => setFiltro(filtro === k ? '' : k)}>{lbl}</Chip>
        ))}
      </div>
      <div className="relative mt-1.5 mb-6 overflow-hidden rounded-2xl border border-border bg-muted px-4.5 pt-6.5 pb-7.5 max-sm:px-2.5">
        <div className="ficha-eje relative h-1 rounded-sm">
          {anios.map((y) => <span key={y} className="ficha-marca absolute top-3 -translate-x-1/2 text-2xs font-extrabold whitespace-nowrap text-muted-foreground" style={{ left: pos(Math.max(t0, new Date(y, 0, 1).getTime())) }}>{y}</span>)}
          {it.map((x, n) => (
            <button key={n} type="button" style={{ left: pos(fechaLocal(x.f).getTime()), ...c(T[x.k]![2]) }}
              className={cn('ficha-punto absolute top-1/2 size-3.5 cursor-pointer rounded-full p-0 transition-transform hover:z-2 animable:hover:scale-150', FOCO, filtro && filtro !== x.k && 'pointer-events-none opacity-10')}
              title={`${x.t} · ${fechaPv(x.f)}`} aria-label={`${x.t} del ${fechaPv(x.f)}`} onClick={() => ir(n)} />
          ))}
          <span className="ficha-hoy absolute -top-5.5 -translate-x-1/2 text-2xs font-extrabold text-primary dark:text-primary-claro" style={{ left: pos(Date.now()) }}>Hoy</span>
        </div>
      </div>
      <div className="relative pl-1">
        {it.map((x, n) => {
          if (filtro && filtro !== x.k) return null;
          const [, ic, col] = T[x.k]!;
          const m = mesAnio(x.f);
          const cabMes = m !== mes ? <div className="mt-4 mb-2 ml-11.5 text-2xs font-extrabold tracking-widest text-muted-foreground uppercase first:mt-0 max-sm:ml-10">{m.charAt(0).toUpperCase() + m.slice(1)}</div> : null;
          mes = m;
          const cuerpo = (
            <>
              <span style={c(col)} className="ficha-color relative z-1 inline-grid size-9.5 flex-none place-items-center rounded-full border-2"><Icono n={ic} /></span>
              <div className="min-w-0 flex-1 rounded-2xl border border-border bg-muted px-3.5 py-2"><div className="text-sm font-extrabold">{x.t}</div>{x.d && <div className="font-mono text-xs text-muted-foreground">{x.d}</div>}</div>
              <time className="text-xs font-bold whitespace-nowrap text-muted-foreground max-sm:hidden">{fechaPv(x.f)}<small className="block text-2xs font-semibold">{hace(x.f)}</small></time>
              {x.u && <Icono n="chevron-right" className="ml-1 text-muted-foreground" />}
            </>
          );
          const cls = cn('ficha-hilo relative flex items-center gap-3.5 py-2 animable:animate-pac-entra max-sm:gap-2.5', x.u && `rounded-2xl text-inherit no-underline transition-all hover:bg-muted animable:hover:translate-x-1 ${FOCO}`, flash === n && 'animable:animate-ficha-destello');
          return (
            <div key={n} className="contents">
              {cabMes}
              {x.u?.startsWith('/') ? <Link id={`pvLf${n}`} className={cls} to={x.u}>{cuerpo}</Link> : x.u ? <a id={`pvLf${n}`} className={cls} href={x.u} target="_blank" rel="noopener">{cuerpo}</a> : <div id={`pvLf${n}`} className={cls}>{cuerpo}</div>}
            </div>
          );
        })}
      </div>
    </>
  );
}
