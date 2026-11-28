import { useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import type { DatosDash } from '@ecovita/shared';
import { abrirMenu, Alternar, BotonIcono, Icono, Modal, nf } from '@/kit';
import { BarrasEstado, MapaCalor, TarjetaGrafica, descargarImagen, type PuntoBarra, type Vista } from '@/kit/graficas';
import { oculto } from './usePanel';

/**
 * Gráficas del panel con el menú ⋯ de cada una (dashboard.js › menuGrafica del PHP): Barras / Líneas (solo en 2D),
 * Ver como tabla, Ampliar y Descargar imagen. La principal alterna Citas · Dinero (el «Flujo de efectivo» del PHP:
 * ingresos frente a egresos) cuando el usuario ve los dos bloques; el perfil Finanzas arranca en Dinero.
 */
type Hijo = (vista: Vista, giro: boolean, op: { linea: boolean; tabla: boolean }) => ReactNode;

export function GraficaPanel({ clave, titulo, sub, icono, conLinea, extra, children }: {
  clave: string; titulo: string; sub: string; icono: string; conLinea?: boolean; extra?: ReactNode; children: Hijo;
}) {
  const [linea, setLinea] = useState(false), [tabla, setTabla] = useState(false), [grande, setGrande] = useState(false);
  const caja = useRef<HTMLDivElement>(null);
  const menu = (e: MouseEvent<HTMLElement>) => abrirMenu(e.currentTarget, [
    conLinea && { txt: linea ? 'Ver en barras' : 'Ver en líneas', ico: linea ? 'chart-column' : 'activity', fn: () => setLinea((l) => !l) },
    conLinea && { txt: tabla ? 'Ver la gráfica' : 'Ver como tabla', ico: tabla ? 'chart-column' : 'list', fn: () => setTabla((t) => !t) },
    { txt: 'Ampliar', ico: 'maximize', fn: () => setGrande(true) },
    { txt: 'Descargar imagen', ico: 'download', fn: () => { const s = caja.current?.querySelector<SVGSVGElement>('svg.ck-graf__svg'); if (s) void descargarImagen(s, titulo.toLowerCase().replace(/\s+/g, '-')); } },
  ]);
  const acciones = <>{extra}<BotonIcono icono="ellipsis" etiqueta={`Más opciones de «${titulo}»`} onClick={menu} /></>;
  return (
    <div ref={caja} className="dsh-graf">
      <TarjetaGrafica clave={clave} titulo={titulo} sub={sub} icono={icono} acciones={acciones}>
        {(vista, giro) => children(vista, giro, { linea, tabla })}
      </TarjetaGrafica>
      <Modal abierto={grande} onCerrar={() => setGrande(false)} titulo={titulo} subtitulo={sub} icono={icono} tamano="xl">
        {grande && children('2d', false, { linea, tabla: false })}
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
      return { clave: k, etiqueta: etq(k, agr), valor: ing, desglose: privado ? [] : [{ n: 'Ingresos', v: ing }, { n: 'Egresos', v: gas }, { n: 'Neto', v: fi.serie.neto[i] ?? 0 }] };
    })
    : (ag?.puntos ?? []).map((p) => ({ clave: p.k, etiqueta: etq(p.k, agr), valor: p.v, previo: p.previo ?? undefined, nota: p.fuera ?? undefined, anotacion: p.anotaciones.join(' · ') || undefined, desglose: p.desglose, personas: p.medicos }));
  const ambos = !!ag && !!fi;
  const extra = ambos ? <Alternar etiqueta="Qué mostrar" valor={que} onCambiar={(v) => setQue(v as 'citas' | 'dinero')}
    opciones={[{ valor: 'citas', etiqueta: 'Citas' }, { valor: 'dinero', etiqueta: 'Dinero' }]} /> : undefined;
  return (
    <GraficaPanel clave={`dash:${uid}:${dinero ? 'flujo' : 'citas'}`} conLinea extra={extra} icono={dinero ? 'activity' : 'chart-column'}
      titulo={dinero ? 'Flujo de efectivo' : `Citas por ${agr === 'dia' ? 'día' : agr}`}
      sub={dinero ? `${d.rango.etiqueta} · cobros de Agenda, Ventas y POS frente a gastos` : `${d.rango.etiqueta} · la barra clara detrás es el período anterior`}>
      {(vista, giro, op) => (
        <BarrasEstado vista={vista} giro={giro} linea={op.linea} tabla={op.tabla} datos={puntos}
          meta={!dinero && agr === 'dia' ? d.metas.citas_dia ?? undefined : undefined} etiqueta={dinero ? 'Ingresos del período' : 'Citas del período'}
          etiquetaPico={agr === 'dia' ? 'Día pico' : 'Pico'}
          formato={(v) => (dinero ? oculto(privado, `RD$ ${nf(v, 0)}`) : `${nf(v)} ${v === 1 ? 'cita' : 'citas'}`)}
          accion={!dinero && agr === 'dia' ? (p) => ({ texto: 'Ver las citas de ese día', onClick: () => ir(`/agenda?dia=${p.clave}`) }) : undefined} />
      )}
    </GraficaPanel>
  );
}

const HORA = (h: number) => `${h % 12 || 12} ${h < 12 ? 'a. m.' : 'p. m.'}`;
const DIAS_L = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'], DIAS_N = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];

export function GraficaCalor({ d, uid }: { d: DatosDash; uid: number }) {
  const ir = useNavigate();
  if (!d.agenda?.ok) return null;
  const { m, hmin, hmax } = d.agenda.d.citas.heat, horas = Array.from({ length: hmax - hmin + 1 }, (_, i) => hmin + i);
  return (
    <div className="dsh-mapawrap">
      <GraficaPanel clave={`dash:${uid}:calor`} titulo="Mapa de calor de la agenda" icono="flame" sub={`Qué días y horas se llena · ${d.rango.etiqueta} · sin canceladas`}>
        {(vista, giro) => (
          <MapaCalor vista={vista} giro={giro} etiqueta="Citas por día de la semana y hora" etiquetaPico="Hora pico" formato={(v) => `${nf(v)} ${v === 1 ? 'cita' : 'citas'}`}
            filas={DIAS_L} columnas={horas.map(HORA)} ejeColumnas={horas.map((h) => `${h % 12 || 12}${h < 12 ? 'a' : 'p'}`)}
            valores={m.map((fila) => horas.map((h) => fila[h] ?? 0))}
            detalle={() => ({ accion: { texto: 'Abrir la agenda', onClick: () => ir('/agenda') } })} />
        )}
      </GraficaPanel>
      <Lectura m={m} rangoHoy={d.rango.id === 'hoy'} />
    </div>
  );
}

/** Lectura rápida del mapa de calor (dashboard.js › renderCalor): día más ocupado, hora pico, la más tranquila y mañana/tarde. */
function Lectura({ m, rangoHoy }: { m: number[][]; rangoHoy: boolean }) {
  const porDia = m.map((f) => f.reduce((s, x) => s + x, 0)), total = porDia.reduce((s, x) => s + x, 0);
  if (!total) return null;
  const porHora = Array.from({ length: 24 }, (_, h) => m.reduce((s, f) => s + (f[h] ?? 0), 0));
  const dPico = porDia.indexOf(Math.max(...porDia)), conCitas = porHora.map((n, h) => [h, n] as const).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
  const [hPico, nPico] = conCitas[0]!, [hCalma, nCalma] = conCitas[conCitas.length - 1]!;
  const manana = porHora.slice(0, 12).reduce((s, x) => s + x, 0), pm = Math.round((manana / total) * 100);
  const fila = (icono: string, l: string, v: string, sub: string, cap = false) => <li><Icono n={icono} /><span><small>{l}</small><b className={cap ? 'is-cap' : undefined}>{v}</b><em>{sub}</em></span></li>;
  return (
    <aside className="ck-card dsh-lectura" aria-label="Lectura rápida del mapa de calor">
      <h3><Icono n="sparkles" />Lectura rápida</h3>
      <ul>
        {fila('calendar-days', 'Día más ocupado', DIAS_N[dPico]!, `${nf(porDia[dPico])} citas · ${Math.round((porDia[dPico]! / total) * 100)} % del período`, true)}
        {fila('clock', 'Hora pico', HORA(hPico), `${nf(nPico)} citas a esa hora`)}
        {hCalma !== hPico && fila('coffee', 'Hora más tranquila', HORA(hCalma), `${nf(nCalma)} ${nCalma === 1 ? 'cita' : 'citas'}`)}
        {fila(pm >= 50 ? 'sun' : 'moon', 'Mañana frente a tarde', `${pm} % / ${100 - pm} %`, pm >= 50 ? 'Se llena más en la mañana' : 'Se llena más en la tarde')}
      </ul>
      {rangoHoy && <p className="dsh-vacio"><Icono n="info" />Con «Hoy» solo se ve el día actual. Elige 30 días o Mes para ver el patrón.</p>}
    </aside>
  );
}
