import { useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import type { DatosDash, FinanzasDash } from '@ecovita/shared';
import { abrirMenu, Alternar, BotonIcono, Icono, Modal, horaCorta, moneyCorto, nf, Tarjeta, Apilado, Vacio } from '@/kit';
import { TablaCalor } from './TablaCalor';
import { BarrasEstado, BarrasSeries, MapaCalor, TarjetaGrafica, descargarImagen, type PuntoBarra, type Vista } from '@/kit/graficas';
import { oculto } from './usePanel';
import { LECTURA, LECTURA_FILA, VACIO } from './clases';

/**
 * Gráficas del panel con el menú ⋯ de cada una: Barras / Líneas (solo en 2D),
 * Ver como tabla, Ampliar y Descargar imagen. La principal alterna Citas · Dinero («Flujo de efectivo»:
 * ingresos frente a egresos) cuando el usuario ve los dos bloques; el perfil Finanzas arranca en Dinero.
 */
type Hijo = (vista: Vista, giro: boolean, op: { linea: boolean; tabla: boolean }) => ReactNode;

export function GraficaPanel({ clave, titulo, sub, icono, conLinea, conTabla = conLinea, extra, children }: {
  clave: string; titulo: string; sub: string; icono: string; conLinea?: boolean; conTabla?: boolean; extra?: ReactNode; children: Hijo;
}) {
  const [linea, setLinea] = useState(false), [tabla, setTabla] = useState(false), [grande, setGrande] = useState(false);
  // «Ampliar» con su propio 2D · 3D (GRA-008); en líneas la vista es solo 2D
  const [vistaGrande, setVistaGrande] = useState<Vista>('2d');
  const caja = useRef<HTMLDivElement>(null);
  const svgDe = () => caja.current?.querySelector<SVGSVGElement>('svg.ck-graf__svg') ?? null;
  const menu = (e: MouseEvent<HTMLElement>) => abrirMenu(e.currentTarget, [
    conLinea && { txt: linea ? 'Ver en barras' : 'Ver en líneas', ico: linea ? 'chart-column' : 'activity', fn: () => setLinea((l) => !l) },
    conTabla && { txt: tabla ? 'Ver la gráfica' : 'Ver como tabla', ico: tabla ? 'chart-column' : 'list', fn: () => setTabla((t) => !t) },
    { txt: 'Ampliar', ico: 'maximize', fn: () => setGrande(true) },
    // Solo si la vista de ahora es un SVG (las barras horizontales y el calor en 2D no lo son: GRA-002)
    !!svgDe() && { txt: 'Descargar imagen', ico: 'download', fn: () => { const s = svgDe(); if (s) void descargarImagen(s, titulo.toLowerCase().replace(/\s+/g, '-')); } },
  ]);
  const acciones = <>{extra}<BotonIcono icono="ellipsis" etiqueta={`Más opciones de «${titulo}»`} onClick={menu} /></>;
  return (
    <div ref={caja} className="min-w-0 [&>.ck-grafcard]:h-full [&>.ck-grafcard]:content-start">
      <TarjetaGrafica clave={clave} titulo={titulo} sub={sub} icono={icono} acciones={acciones}>
        {(vista, giro) => children(vista, giro, { linea, tabla })}
      </TarjetaGrafica>
      <Modal abierto={grande} onCerrar={() => setGrande(false)} titulo={titulo} subtitulo={sub} icono={icono} tamano="xl">
        {grande && <Apilado>
          {!linea && <Alternar etiqueta={`Vista de «${titulo}»`} valor={vistaGrande} onCambiar={(v) => setVistaGrande(v as Vista)}
            opciones={[{ valor: '2d', etiqueta: '2D' }, { valor: '3d', etiqueta: '3D' }]} />}
          {children(linea ? '2d' : vistaGrande, false, { linea, tabla: false })}
        </Apilado>}
      </Modal>
    </div>
  );
}

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'], DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
export const etq = (k: string, agr: string) => {
  const f = new Date(`${k}T12:00:00Z`);
  return agr === 'mes' ? `${MESES[f.getUTCMonth()]} ${f.getUTCFullYear()}` : agr === 'semana' ? `sem. ${f.getUTCDate()} ${MESES[f.getUTCMonth()]}` : `${DIAS[f.getUTCDay()]} ${f.getUTCDate()}`;
};

export function GraficaPrincipal({ d, uid, privado }: { d: DatosDash; uid: number; privado: boolean }) {
  const ir = useNavigate(), agr = d.rango.agrupar;
  const ag = d.agenda?.ok ? d.agenda.d : null, fi = d.finanzas?.ok ? d.finanzas.d : null;
  const [que, setQue] = useState<'citas' | 'dinero'>(d.perfil.id === 'contabilidad' && fi ? 'dinero' : ag ? 'citas' : 'dinero');
  if (!ag && !fi) return null;
  const dinero = que === 'dinero' && !!fi;
  const puntos: PuntoBarra[] = dinero
    ? d.keys.map((k, i) => {
      const ing = fi.serie.ingresos[i] ?? 0, gas = fi.serie.gastos[i] ?? 0;
      return { clave: k, etiqueta: etq(k, agr), valor: ing, desglose: privado ? [] : [{ n: 'Ingresos', v: ing }, { n: 'Gastos', v: gas }, { n: 'Neto', v: fi.serie.neto[i] ?? 0 }] };
    })
    : (ag?.puntos ?? []).map((p) => ({ clave: p.k, etiqueta: etq(p.k, agr), valor: p.v, previo: p.previo ?? undefined, nota: p.fuera ?? undefined, anotacion: p.anotaciones.join(' · ') || undefined, desglose: p.desglose, personas: p.medicos }));
  const ambos = !!ag && !!fi;
  const extra = ambos ? <Alternar etiqueta="Qué mostrar" valor={que} onCambiar={(v) => setQue(v as 'citas' | 'dinero')}
    opciones={[{ valor: 'citas', etiqueta: 'Citas' }, { valor: 'dinero', etiqueta: 'Dinero' }]} /> : undefined;
  return (
    <GraficaPanel clave={`dash:${uid}:${dinero ? 'flujo' : 'citas'}`} conLinea extra={extra} icono={dinero ? 'activity' : 'chart-column'}
      titulo={dinero ? 'Flujo de efectivo' : `Citas por ${agr === 'dia' ? 'día' : agr}`}
      sub={dinero ? `${d.rango.etiqueta} · cobros de Agenda, Ventas y POS frente a gastos` : `${d.rango.etiqueta} · la barra clara detrás es el período anterior`}>
      {(vista, giro, op) => !puntos.some((p) => p.valor > 0) ? (
        <Vacio icono={dinero ? 'activity' : 'calendar-x'} titulo={dinero ? 'Sin cobros en este período' : 'Sin citas en este período'}
          detalle="Elige otro período arriba para ver la gráfica." />
      ) : dinero && fi ? (
        <FlujoEfectivo d={d} fi={fi} vista={vista} giro={giro} privado={privado} />
      ) : (
        <BarrasEstado vista={vista} giro={giro} linea={op.linea} tabla={op.tabla} datos={puntos}
          meta={!dinero && agr === 'dia' ? d.metas.citas_dia ?? undefined : undefined} etiqueta={dinero ? 'Ingresos del período' : 'Citas del período'}
          etiquetaPico={agr === 'dia' ? 'Día pico' : 'Pico'}
          formato={(v) => (dinero ? oculto(privado, moneyCorto(v)) : `${nf(v)} ${v === 1 ? 'cita' : 'citas'}`)}
          accion={!dinero && agr === 'dia' ? (p) => ({ texto: 'Ver las citas de ese día', onClick: () => ir(`/agenda?dia=${p.clave}`) }) : undefined} />
      )}
    </GraficaPanel>
  );
}

/** Flujo de efectivo: ingresos y egresos por período, totales y, a pedido, el neto acumulado. */
function FlujoEfectivo({ d, fi, vista, giro, privado }: { d: DatosDash; fi: FinanzasDash; vista: Vista; giro: boolean; privado: boolean }) {
  const [acum, setAcum] = useState(false);
  const suma = (xs: number[]) => xs.reduce((a, b) => a + b, 0), $ = (v: number) => oculto(privado, moneyCorto(v));
  let corre = 0;
  const acumulado = fi.serie.neto.map((v) => (corre += v));
  const ti = suma(fi.serie.ingresos), te = suma(fi.serie.gastos);
  return (
    <Apilado>
      <ul className="m-0 flex list-none flex-wrap items-center gap-x-5 gap-y-1.5 p-0 text-sm [&>li]:grid [&_span]:text-2xs [&_span]:text-muted-foreground [&_b]:whitespace-nowrap [&_b]:tabular-nums">
        <li><span>Ingresos</span><b>{$(ti)}</b></li><li><span>Gastos</span><b>{$(te)}</b></li>
        <li className={ti - te >= 0 ? '[&_b]:text-ok-texto' : '[&_b]:text-destructive-texto'}><span>Neto</span><b>{$(ti - te)}</b></li>
        <li className="ml-auto"><Alternar etiqueta="Neto acumulado" valor={acum ? 'si' : 'no'} onCambiar={(v) => setAcum(v === 'si')}
          opciones={[{ valor: 'no', etiqueta: 'Por período' }, { valor: 'si', etiqueta: 'Neto acumulado' }]} /></li>
      </ul>
      <BarrasSeries vista={vista} giro={giro} etiqueta="Flujo de efectivo" etiquetas={d.keys.map((k) => etq(k, d.rango.agrupar))}
        series={[{ nombre: 'Ingresos', valores: fi.serie.ingresos, color: 'var(--ck-ok)' }, { nombre: 'Gastos', valores: fi.serie.gastos, color: 'var(--ck-danger)' },
          ...(acum ? [{ nombre: 'Neto acumulado', valores: acumulado, tipo: 'linea' as const, color: 'var(--ck-acc)' }] : [])]}
        formato={(v) => $(v)} formatoEje={privado ? ejePrivado : undefined} etiquetaPico="Período con más ingresos" />
    </Apilado>
  );
}

const HORA = horaCorta;
/** En modo privado los montos del eje también se ocultan (GRA-001). */
export const ejePrivado = () => '••••';
const DIAS_L = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'], DIAS_N = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];

export function GraficaCalor({ d, uid }: { d: DatosDash; uid: number }) {
  const ir = useNavigate();
  if (!d.agenda?.ok) return null;
  // Al menos de 8 a. m. a 5 p. m., aunque haya pocos datos
  const { m, hmin: h0, hmax: h1 } = d.agenda.d.citas.heat, hmin = Math.min(h0, 8), hmax = Math.max(h1, 17);
  const horas = Array.from({ length: hmax - hmin + 1 }, (_, i) => hmin + i), hay = m.some((f) => f.some((x) => x > 0));
  // Cuántos lunes, martes… tiene el período completo (fila 0 = lunes); el mapa incluye las citas ya agendadas
  const veces = [0, 0, 0, 0, 0, 0, 0];
  for (let t = new Date(`${d.rango.desde}T12:00:00Z`), fin = new Date(`${d.rango.hasta}T12:00:00Z`); t <= fin; t.setUTCDate(t.getUTCDate() + 1)) veces[(t.getUTCDay() + 6) % 7]!++;
  return (
    <div className={hay ? 'grid grid-cols-mapa items-stretch gap-4' : 'grid'}>
      <GraficaPanel clave={`dash:${uid}:calor`} conTabla titulo="Mapa de calor de la agenda" icono="flame" sub={`Qué días y horas se llena · ${d.rango.etiqueta} · sin canceladas`}>
        {(vista, giro, op) => !hay ? <Vacio icono="flame" titulo="Sin citas en este período" detalle="Elige otro período arriba para ver cuándo se llena la agenda." />
          : op.tabla ? <TablaCalor m={m} /> : (
          <MapaCalor vista={vista} giro={giro} etiqueta="Citas por día de la semana y hora" etiquetaPico="Hora pico" formato={(v) => `${nf(v)} ${v === 1 ? 'cita' : 'citas'}`}
            filas={DIAS_L} columnas={horas.map(HORA)} ejeColumnas={horas.map(horaCorta)}
            valores={m.map((fila) => horas.map((h) => fila[h] ?? 0))}
            detalle={(f, c) => {
              // Promedio por cada lunes, martes… del período y el total de ese día de la semana
              const n = veces[f] || 1, v = m[f]?.[horas[c]!] ?? 0, tot = (m[f] ?? []).reduce((a, x) => a + (x ?? 0), 0);
              return { comparacion: `${nf(v / n, 1)} por ${DIAS_N[f]} en promedio (${n} ${DIAS_N[f]}${n === 1 ? '' : 's'} en el período)`,
                nota: `Todo el ${DIAS_N[f]}: ${nf(tot)} citas`, accion: { texto: 'Abrir la agenda', onClick: () => ir('/agenda') } };
            }} />
        )}
      </GraficaPanel>
      <Lectura m={m} rangoHoy={d.rango.id === 'hoy'} />
    </div>
  );
}

/** Lectura rápida del mapa de calor: día más ocupado, hora pico, la más tranquila y mañana/tarde. */
function Lectura({ m, rangoHoy }: { m: number[][]; rangoHoy: boolean }) {
  const porDia = m.map((f) => f.reduce((s, x) => s + x, 0)), total = porDia.reduce((s, x) => s + x, 0);
  if (!total) return null;
  const porHora = Array.from({ length: 24 }, (_, h) => m.reduce((s, f) => s + (f[h] ?? 0), 0));
  const dPico = porDia.indexOf(Math.max(...porDia)), conCitas = porHora.map((n, h) => [h, n] as const).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
  const [hPico, nPico] = conCitas[0]!, [hCalma, nCalma] = conCitas[conCitas.length - 1]!;
  const manana = porHora.slice(0, 12).reduce((s, x) => s + x, 0), pm = Math.round((manana / total) * 100);
  const fila = (icono: string, l: string, v: string, sub: string, cap = false) => <li className={LECTURA_FILA}><Icono n={icono} /><span><small>{l}</small><b className={cap ? 'capitalize' : undefined}>{v}</b><em>{sub}</em></span></li>;
  return (
    <Tarjeta libre como="aside" clase={LECTURA} aria-label="Lectura rápida del mapa de calor">
      <h3><Icono n="sparkles" />Lectura rápida</h3>
      <ul className="m-0 grid list-none gap-2 p-0">
        {fila('calendar-days', 'Día más ocupado', DIAS_N[dPico]!, `${nf(porDia[dPico])} ${porDia[dPico] === 1 ? 'cita' : 'citas'} · ${Math.round((porDia[dPico]! / total) * 100)} % del período`, true)}
        {fila('clock', 'Hora pico', HORA(hPico), `${nf(nPico)} ${nPico === 1 ? 'cita' : 'citas'} a esa hora`)}
        {hCalma !== hPico && fila('coffee', 'Hora más tranquila', HORA(hCalma), `${nf(nCalma)} ${nCalma === 1 ? 'cita' : 'citas'}`)}
        {fila(pm >= 50 ? 'sun' : 'moon', 'Mañana frente a tarde', `${pm} % / ${100 - pm} %`, pm >= 50 ? 'Se llena más en la mañana' : 'Se llena más en la tarde')}
      </ul>
      {rangoHoy && <p className={VACIO}><Icono n="info" />Con «Hoy» solo se ve el día actual. Elige 30 días o Mes para ver el patrón.</p>}
    </Tarjeta>
  );
}
