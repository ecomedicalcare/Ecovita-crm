import { memo, useCallback } from 'react';
import { colorEmp, inicialesEmp, type FiltrosEmp, type PulsoEmp } from '@ecovita/shared';
import { Icono, Leyenda, ListaBarras, MiniMedidor, type Cifra, corta, nf, usePaleta } from '@/kit';
import { GraficaBarras } from '@/kit/graficas';
import { Grafica } from '@/kit/graficas/Grafica';
import '@/kit/estilos/modulos/empresas.css';

/**
 * Pulso de salud ocupacional en el panel «Resumen» (tarjetas y panel propio de cada módulo, Carlos, 9-dic-2026).
 * Cabecera «Jornadas de evaluación»; a lo ancho, evaluaciones por semana (hechas y finalizadas, 2D·3D); de dos en dos,
 * las empresas más evaluadas con su personal y las empresas por sector.
 */
type Filtrar = (c: Partial<FiltrosEmp>) => void;

/** Inicio de cada semana de 7 días contada hacia atrás desde hoy, como la cuenta la API. */
const inicioSemana = (i: number) => new Date(Date.now() - ((11 - i) * 7 + 6) * 864e5).toISOString().slice(0, 10);

/** Logo de la empresa con sus iniciales y su color. */
export function LogoEmp({ id, nombre, grande }: { id: number; nombre: string; grande?: boolean }) {
  return <span className={`grid flex-none place-items-center rounded-lg font-bold text-white ${grande ? 'size-9 text-xs' : 'size-7 text-2xs'}`}
    style={{ background: colorEmp(id) }} aria-hidden="true">{inicialesEmp(nombre)}</span>;
}

const Semanas = memo(function Semanas({ d, colores }: { d: PulsoEmp; colores: string[] }) {
  const cfg = useCallback(() => ({ type: 'bar', data: { labels: d.semanas.map((_, i) => (i === 11 ? 'Esta semana' : corta(inicioSemana(i)))), datasets: [
    { label: 'Hechas', data: d.semanas, backgroundColor: colores[0] },
    { label: 'Finalizadas', data: d.semanasFin, backgroundColor: colores[1] }] } }), [d, colores]);
  return <GraficaBarras cfg={cfg} clave="emp:semanas" etiqueta="Evaluaciones a empresas por semana, últimas 12 semanas" etiquetaPico="Semana pico" />;
});

const Sectores = memo(function Sectores({ d, colores }: { d: PulsoEmp['porSector']; colores: string[] }) {
  const top = d.slice(0, 6), resto = d.slice(6).reduce((a, x) => a + x.n, 0);
  const items = [...top.map((x, i) => ({ etiqueta: x.sector, valor: nf(x.n), color: colores[i % colores.length]! })),
    ...(resto ? [{ etiqueta: 'Otros', valor: nf(resto), color: colores[colores.length - 1]! }] : [])];
  const cfg = useCallback(() => ({ type: 'doughnut' as const, data: { labels: items.map((x) => x.etiqueta),
    datasets: [{ data: [...top.map((x) => x.n), ...(resto ? [resto] : [])], backgroundColor: items.map((x) => x.color), borderWidth: 0 }] },
    options: { cutout: '68%', plugins: { legend: { display: false } } } }), [items, top, resto]);
  if (!top.length) return <p className="m-0 text-sm text-muted-foreground">Aún no hay empresas activas.</p>;
  return <><Grafica cfg={cfg} alto={170} etiqueta="Empresas activas por sector" /><Leyenda items={items} /></>;
});

export function Pulso({ d, filtrar }: { d: PulsoEmp | undefined; filtrar: Filtrar }) {
  const pal = usePaleta();
  if (!d) return <div className="ck-card ck-pulse" aria-busy="true"><div className="eco-esqueleto"><i /><i /><i /></div></div>;
  const pendientes = Math.max(0, d.eval_90 - d.fin_90);
  return (
    <div className="ck-card ck-pulse">
      <div className="ck-pulse__cell ck-resumen__ancha">
        <span className="ck-lbl">Evaluaciones por semana · 12 semanas · {nf(pendientes)} por terminar</span>
        <div className={`ck-chartbox${d.semanas.some(Boolean) ? '' : ' is-empty'}`}><Semanas d={d} colores={pal.series} />
          <div className="ck-chartbox__empty">Sin evaluaciones a empresas en estas semanas</div></div>
      </div>
      <div className="ck-pulse__cell">
        <span className="ck-lbl">Más evaluadas · 90 días</span>
        <ListaBarras etiqueta="Empresas más evaluadas" vacio="Sin evaluaciones a empresas en los últimos 90 días."
          filas={d.top.map((t) => ({ clave: t.id, n: t.n, texto: nf(t.n), a: `/empresas/${t.id}`, titulo: `${t.nombre}: ${nf(t.vinc)} empleados vinculados`,
            etiqueta: <span className="flex min-w-0 items-center gap-2"><LogoEmp id={t.id} nombre={t.nombre} />
              <span className="flex min-w-0 flex-col leading-tight"><span className="truncate">{t.nombre}</span>
                <small className="text-2xs text-muted-foreground">{nf(t.vinc)} empleados</small></span></span> }))} />
      </div>
      <div className="ck-pulse__cell">
        <span className="ck-lbl">Empresas activas por sector</span>
        <Sectores d={d.porSector} colores={pal.series} />
      </div>
    </div>
  );
}

/** Cabecera propia del panel de Empresas: cómo van las jornadas de evaluación y qué falta para enviar los reportes. */
export function Jornadas({ d, filtrar, cerrar }: { d: PulsoEmp | undefined; filtrar: Filtrar; cerrar: () => void }) {
  if (!d) return null;
  const ir = (c: Partial<FiltrosEmp>) => { cerrar(); filtrar(c); };
  const datos: [string, string, number, (() => void) | undefined][] = [
    ['circle-check', 'activas', d.activas, () => ir({ activo: '1', correo: '' })],
    ['mail-x', 'sin correo', d.sin_correo, d.sin_correo ? () => ir({ correo: 'no', activo: '1' }) : undefined],
    ['calendar-x', 'sin evaluar (90 d)', d.sinEval90, undefined],
    ['file-text', 'sin firmar', d.borradores, undefined],
  ];
  return (
    <section className="col-span-full flex flex-col gap-3 rounded-2xl border border-solid border-border/60 bg-linear-to-br from-marca/12 via-card to-card p-4 shadow-suave" aria-label="Jornadas de evaluación">
      <div className="flex flex-wrap items-center gap-3">
        <i className="grid size-10 flex-none place-items-center rounded-xl bg-marca text-white not-italic [&_svg]:size-5"><Icono n="hard-hat" /></i>
        <div className="min-w-0 flex-1">
          <h3 className="m-0 text-base font-semibold">Jornadas de evaluación</h3>
          <p className="m-0 text-sm text-muted-foreground"><b className="text-foreground">{nf(d.semanas[11] ?? 0)}</b> esta semana ·{' '}
            <b className="text-foreground">{nf(d.eval_90)}</b> en 90 días · <b className="text-foreground">{nf(d.vinculados)}</b> empleados vinculados</p>
        </div>
        {d.top.length > 0 && <span className="flex flex-none -space-x-2" aria-label={d.top.map((t) => t.nombre).join(', ')}>
          {d.top.map((t) => <span key={t.id} className="rounded-lg ring-2 ring-card" title={`${t.nombre}: ${t.n} evaluaciones`}><LogoEmp id={t.id} nombre={t.nombre} grande /></span>)}
        </span>}
      </div>
      <div className="flex flex-col gap-1">
        <span className="text-xs text-muted-foreground">Evaluaciones de 90 días ya finalizadas (listas para el reporte)</span>
        <MiniMedidor valor={d.fin_90} total={d.eval_90} />
      </div>
      <dl className="m-0 grid grid-cols-2 gap-2 @xl:grid-cols-4">
        {datos.map(([ico, l, v, fn]) => {
          const cuerpo = <><Icono n={ico} /><dt className="order-2 truncate text-xs text-muted-foreground">{l}</dt><dd className="m-0 font-bold tabular-nums">{nf(v)}</dd></>;
          return fn ? <button key={l} type="button" onClick={fn} className="flex min-w-0 cursor-pointer items-center gap-2 rounded-xl border-0 bg-card/70 px-2.5 py-2 text-left text-inherit hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none">{cuerpo}</button>
            : <div key={l} className="flex min-w-0 items-center gap-2 rounded-xl bg-card/70 px-2.5 py-2">{cuerpo}</div>;
        })}
      </dl>
    </section>
  );
}

/** Tarjetas de la página: cada una con la mini gráfica que va con su dato. */
export function cifrasEmp(d: PulsoEmp | undefined, filtrar: Filtrar): Cifra[] {
  const n = (x: number | undefined) => (x === undefined ? '—' : nf(x));
  const s = d?.semanas ?? [], dif = (s[11] ?? 0) - (s[10] ?? 0);
  return [
    { icono: 'building-2', etiqueta: 'Empresas activas', valor: n(d?.activas), nota: d ? `de ${nf(d.total)} registradas` : undefined,
      grafico: d ? { tipo: 'medidor', valor: d.activas, total: d.total } : undefined },
    { icono: 'clipboard-check', etiqueta: 'Evaluaciones · 90 días', valor: n(d?.eval_90), nota: 'por semana, 12 semanas',
      cambio: d ? { texto: `${dif > 0 ? '+' : ''}${nf(dif)} esta semana`, tono: dif > 0 ? 'sube' : dif < 0 ? 'baja' : 'neutro' } : undefined,
      grafico: { tipo: 'barras', v: s } },
    { icono: 'hard-hat', etiqueta: 'Empleados vinculados', valor: n(d?.vinculados), nota: d ? `${nf(d.fin_90)} evaluaciones finalizadas` : undefined,
      grafico: d ? { tipo: 'medidor', valor: d.fin_90, total: d.eval_90 } : undefined },
    { icono: 'mail-x', etiqueta: 'Sin correo', valor: n(d?.sin_correo), nota: 'no reciben el reporte · ver cuáles',
      cambio: d?.sin_correo ? { texto: 'Revisar', tono: 'aviso' } : undefined, onClick: () => filtrar({ correo: 'no', activo: '1' }) },
  ];
}
