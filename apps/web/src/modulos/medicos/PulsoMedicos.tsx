import { memo, useCallback } from 'react';
import type { ResumenMedicos } from '@ecovita/shared';
import { Icono, Leyenda, ListaBarras, MiniMedidor, type Cifra, nf, usePaleta } from '@/kit';
import { DIAS_SEMANA, MapaCalor, TarjetaGrafica, calendarioSemanas } from '@/kit/graficas';
import { Grafica } from '@/kit/graficas/Grafica';
import { enCrm } from './api';
import { Avatar } from './piezas';

/**
 * Pulso del cuerpo médico en el panel «Resumen» (receta de la plantilla de página, Carlos, 9-dic-2026): la gráfica
 * principal es el mapa de calor de consultas por día (2D·3D); debajo, de dos en dos, consultas por médico y médicos
 * por especialidad, y lo que falta firmar con las evaluaciones pendientes por empresa.
 */
const Especialidades = memo(function Especialidades({ d, colores }: { d: ResumenMedicos['porEspecialidad']; colores: string[] }) {
  const top = d.slice(0, 6), resto = d.slice(6).reduce((a, x) => a + x.n, 0);
  const items = [...top.map((x, i) => ({ etiqueta: x.nombre, valor: nf(x.n), color: colores[i % colores.length]! })),
    ...(resto ? [{ etiqueta: 'Otras', valor: nf(resto), color: colores[colores.length - 1]! }] : [])];
  const cfg = useCallback(() => ({ type: 'doughnut' as const, data: { labels: items.map((x) => x.etiqueta),
    datasets: [{ data: [...top.map((x) => x.n), ...(resto ? [resto] : [])], backgroundColor: items.map((x) => x.color), borderWidth: 0 }] },
    options: { cutout: '68%', plugins: { legend: { display: false } } } }), [items, top, resto]);
  if (!top.length) return <p className="m-0 text-sm text-muted-foreground">Aún no hay médicos activos.</p>;
  return <><Grafica cfg={cfg} alto={170} etiqueta="Médicos activos por especialidad" /><Leyenda items={items} /></>;
});

export function PulsoMedicos({ d, verSinFirma }: { d: ResumenMedicos | undefined; verSinFirma: () => void }) {
  const pal = usePaleta();
  if (!d) return <div className="ck-card ck-pulse" aria-busy="true"><div className="eco-esqueleto"><i /><i /><i /></div></div>;
  const k = d.kpi, cal = calendarioSemanas(d.dias), conEmp = d.empresas.length > 0;
  const pend = [
    { clave: 'firma', etiqueta: 'Médicos sin firma o sello', n: k.sinDocumentos, onClick: verSinFirma, icono: 'signature' },
    { clave: 'eval', etiqueta: 'Evaluaciones sin firmar', n: k.evaluaciones, a: enCrm.evaluaciones('?estado=borrador'), icono: 'file-text' },
    { clave: 'notas', etiqueta: 'Notas de evolución sin firmar', n: k.notas, a: '/notas-evolucion', icono: 'notebook-pen' },
    ...(k.sinUsuario ? [{ clave: 'usr', etiqueta: 'Médicos sin usuario', n: k.sinUsuario, icono: 'user-round-x' }] : []),
  ];
  return (
    <div className="ck-card ck-pulse">
      <TarjetaGrafica clave="md:calor" className="ck-resumen__ancha" icono="flame" titulo="Consultas por día"
        sub={`Últimas 5 semanas · hoy ${nf(k.consultasHoy)} consulta(s) y ${nf(k.citasHoy)} cita(s)`}>
        {(v, giro) => <MapaCalor vista={v} giro={giro} etiqueta="Consultas por día de la semana y semana" etiquetaPico="Día pico"
          formato={(n) => `${nf(n)} ${n === 1 ? 'consulta' : 'consultas'}`} filas={DIAS_SEMANA} columnas={cal.columnas} ejeColumnas={cal.eje} pasoColumnas={1} valores={cal.valores} />}
      </TarjetaGrafica>
      <div className="ck-pulse__cell">
        <span className="ck-lbl">Consultas por médico · 30 días</span>
        <ListaBarras etiqueta="Consultas por médico" vacio="Sin consultas en 30 días."
          filas={d.actividad.map((a) => ({ clave: a.id, etiqueta: <span className="flex min-w-0 items-center gap-2"><Avatar foto={a.foto} nombre={a.nombre} sexo={a.sexo} tam="sm" /><span className="truncate">{a.nombre}</span></span>, n: a.n, texto: nf(a.n), a: `/medicos/${a.id}`, titulo: 'Abrir su ficha',
            extra: a.hoy > 0 ? <span className="ck-tag ck-tag--info flex-none">{a.hoy} hoy</span> : undefined }))} />
      </div>
      <div className="ck-pulse__cell">
        <span className="ck-lbl">Médicos por especialidad</span>
        <Especialidades d={d.porEspecialidad} colores={pal.series} />
      </div>
      <div className={`ck-pulse__cell${conEmp ? '' : ' ck-resumen__ancha'}`}>
        <span className="ck-lbl">Pendientes de firma</span>
        <ListaBarras etiqueta="Pendientes de firma" vacio="Nada pendiente."
          filas={pend.map((p) => ({ ...p, texto: nf(p.n), color: p.n ? 'var(--color-aviso)' : undefined,
            etiqueta: <><Icono n={p.icono} /> {p.etiqueta}</> }))} />
      </div>
      {conEmp && <div className="ck-pulse__cell">
        <span className="ck-lbl">Evaluaciones sin firmar por empresa</span>
        <ListaBarras etiqueta="Evaluaciones sin firmar por empresa" vacio=""
          filas={d.empresas.map((e) => ({ clave: e.id, etiqueta: <><Icono n="building-2" /> {e.nombre}</>, n: e.pend, texto: nf(e.pend), a: enCrm.evaluaciones(`?empresa=${e.id}&estado=borrador`) }))} />
      </div>}
    </div>
  );
}

/**
 * Cabecera propia del panel de Médicos (su identidad): quién está atendiendo hoy, con sus fotos, y cuánto de la agenda
 * del día ya se convirtió en consulta.
 */
export function HoyEnConsulta({ d }: { d: ResumenMedicos | undefined }) {
  if (!d) return null;
  const k = d.kpi, hoy = d.actividad.filter((a) => a.hoy > 0);
  const datos: [string, string, number][] = [['stethoscope', 'activos', k.activos], ['layers', 'especialidades', k.especialidades], ['user-round-x', 'sin usuario', k.sinUsuario], ['signature', 'sin firma o sello', k.sinDocumentos]];
  return (
    <section className="col-span-full flex flex-col gap-3 rounded-2xl border border-solid border-border/60 bg-linear-to-br from-marca/12 via-card to-card p-4 shadow-suave" aria-label="Hoy en consulta">
      <div className="flex flex-wrap items-center gap-3">
        <i className="grid size-10 flex-none place-items-center rounded-lg bg-marca text-white not-italic [&_svg]:size-5"><Icono n="stethoscope" /></i>
        <div className="min-w-0 flex-1">
          <h3 className="m-0 text-base font-semibold">Hoy en consulta</h3>
          <p className="m-0 text-sm text-muted-foreground">
            <b className="text-foreground">{nf(k.consultasHoy)}</b> consultas · <b className="text-foreground">{nf(k.citasHoy)}</b> citas ·{' '}
            <b className="text-foreground">{nf(hoy.length)}</b> {hoy.length === 1 ? 'médico atendiendo' : 'médicos atendiendo'}</p>
        </div>
        {hoy.length > 0 && <span className="flex flex-none -space-x-2" aria-label={hoy.map((a) => a.nombre).join(', ')}>
          {hoy.slice(0, 5).map((a) => <span key={a.id} className="rounded-full ring-2 ring-card" title={`${a.nombre}: ${a.hoy} hoy`}><Avatar foto={a.foto} nombre={a.nombre} sexo={a.sexo} tam="sm" /></span>)}
        </span>}
      </div>
      <div className="flex flex-col gap-1">
        <span className="text-xs text-muted-foreground">Citas del día que ya pasaron a consulta</span>
        <MiniMedidor valor={Math.min(k.consultasHoy, k.citasHoy)} total={k.citasHoy} />
      </div>
      <dl className="m-0 grid grid-cols-2 gap-2 @xl:grid-cols-4">
        {datos.map(([ico, l, v]) => <div key={l} className="flex min-w-0 items-center gap-2 rounded-lg bg-card/70 px-2.5 py-2">
          <Icono n={ico} /><dt className="order-2 truncate text-xs text-muted-foreground">{l}</dt><dd className="m-0 font-bold tabular-nums">{nf(v)}</dd></div>)}
      </dl>
    </section>
  );
}

/** Tarjetas de la página (Carlos, 9-dic-2026): cada una con la mini gráfica que va con su dato. */
export function cifrasMedicos(d: ResumenMedicos | undefined, verSinFirma: () => void): Cifra[] {
  const k = d?.kpi, n = (x: number | undefined) => (x === undefined ? '—' : nf(x));
  const dias = d?.dias ?? [], hoy = dias.at(-1)?.n ?? 0, ayer = dias.at(-2)?.n ?? 0, dif = hoy - ayer;
  return [
    { icono: 'stethoscope', etiqueta: 'Médicos activos', valor: n(k?.activos), nota: k ? `de ${nf(k.total)} en total` : undefined,
      grafico: k ? { tipo: 'medidor', valor: k.activos, total: k.total } : undefined },
    { icono: 'activity', etiqueta: 'Consultas hoy', valor: n(k?.consultasHoy), nota: 'últimos 14 días',
      cambio: dias.length > 1 ? { texto: `${dif > 0 ? '+' : ''}${nf(dif)} vs ayer`, tono: dif > 0 ? 'sube' : dif < 0 ? 'baja' : 'neutro' } : undefined,
      grafico: { tipo: 'barras', v: dias.slice(-14).map((x) => x.n) } },
    { icono: 'calendar-heart', etiqueta: 'Citas hoy', valor: n(k?.citasHoy), nota: k ? `${nf(Math.min(k.consultasHoy, k.citasHoy))} ya en consulta` : undefined,
      grafico: k ? { tipo: 'medidor', valor: Math.min(k.consultasHoy, k.citasHoy), total: k.citasHoy } : undefined },
    { icono: 'signature', etiqueta: 'Sin firma o sello', valor: n(k?.sinDocumentos), nota: k ? `de ${nf(k.activos)} activos · ver cuáles` : undefined,
      cambio: k?.sinDocumentos ? { texto: 'Revisar', tono: 'aviso' } : undefined, onClick: verSinFirma },
  ];
}
