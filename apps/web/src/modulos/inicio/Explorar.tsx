import { lazy, Suspense, useState } from 'react';
import type { DatosDash, Estados } from '@ecovita/shared';
import { Alternar, Icono, PestanasGoo, moneyCorto, nf, Tarjeta } from '@/kit';
import { BarrasSeries } from '@/kit/graficas';
import { Columnas } from './Columnas';
import { FalloBloque } from './Estados';
import { useAlVer, useTrasTelon } from './useAlVer';
import { ESTADO_CITA } from './estadosCita';
import { GraficaPanel, ejePrivado, etq } from './Graficas';
import { oculto } from './usePanel';
import { cn } from '@/lib/utils';
import { BARRA_CUENTA, CUENTAS, MINI, SEC_T } from './clases';

/**
 * «Explorar»: filtro por área (Todo · Finanzas · Agenda) y cada
 * gráfica con su menú ⋯ (ampliar, descargar). Las de barras van con BarrasSeries horizontal (2D · 3D y burbuja, §1i);
 * «Estado de las citas» es dona (Chart.js). Cuentas y saldos es una lista (no es gráfica): cada caja y banco enmascarado.
 */
type Area = 'todo' | 'finanzas' | 'agenda';
const ORIGEN: Record<string, string> = { web: 'Por la web', admin: 'En la clínica' };
const etqMov = (t: string) => t.charAt(0).toUpperCase() + t.slice(1).replace(/_/g, ' ');

function Barras({ clave, titulo, sub, icono, filas, dinero, privado, extra }: {
  clave: string; titulo: string; sub: string; icono: string; filas: { k: string; v: number }[]; dinero: boolean; privado: boolean; extra?: React.ReactNode;
}) {
  if (!filas.length) return null; // una tarjeta vacía no aporta
  const f = filas.slice(0, 8);
  return (
    <GraficaPanel clave={`dash:x:${clave}`} titulo={titulo} sub={sub} icono={icono} extra={extra}>
      {(vista, giro) => (
        <BarrasSeries horizontal vista={vista} giro={giro} etiqueta={titulo} etiquetas={f.map((x) => x.k)} series={[{ nombre: dinero ? 'RD$' : 'Cantidad', valores: f.map((x) => x.v) }]}
          formato={(v) => (dinero ? oculto(privado, moneyCorto(v)) : nf(v))} formatoEje={dinero && privado ? ejePrivado : undefined} etiquetaPico="El mayor" />
      )}
    </GraficaPanel>
  );
}

export function Explorar({ d, privado }: { d: DatosDash; privado: boolean }) {
  const [area, setArea] = useState<Area>('todo'), [servRd, setServRd] = useState(true);
  // Las ~10 gráficas de Explorar se arman cuando el telón ya se abrió y el
  // navegador quedó libre, o antes si se baja hasta ahí: así lo de arriba aparece antes (28-dic-2026). Al imprimir, igual.
  const [caja, cerca] = useAlVer<HTMLDivElement>('25% 0px'), libre = useTrasTelon(), visto = cerca || libre;
  const fi = d.finanzas, ag = d.agenda?.ok ? d.agenda.d : null, x = fi?.ok ? fi.d.explora : null;
  if (!fi && !ag) return null;
  const verFi = area !== 'agenda' && !!fi, verAg = area !== 'finanzas' && !!ag;
  const est = ag?.citas.estados;
  // Cada tarjeta que tiene algo que mostrar, en orden (una gráfica sin filas no aporta y no ocupa lugar en la columna)
  const tarjetas = () => {
    const t: React.ReactElement[] = [];
    const barras = (p: React.ComponentProps<typeof Barras>) => { if (p.filas.length) t.push(<Barras key={p.clave} {...p} />); };
    if (verFi && fi && !fi.ok) t.push(<FalloBloque key="fallo-fi" titulo="Dinero" error={fi.error} />);
    if (verFi && fi?.ok) {
      barras({ clave: 'metodos', titulo: 'Métodos de pago', sub: 'Lo cobrado en el período', icono: 'credit-card', filas: fi.d.metodos.map((m) => ({ k: m.k, v: m.t })), dinero: true, privado });
      barras({ clave: 'servicios', titulo: 'Servicios estrella', sub: servRd ? 'Lo cobrado por servicio' : 'Veces que se cobró cada servicio', icono: 'star',
        filas: fi.d.servicios.map((m) => ({ k: m.k, v: servRd ? m.t : m.n })).sort((a, b) => b.v - a.v), dinero: servRd, privado,
        extra: <Alternar etiqueta="Servicios estrella en" valor={servRd ? 'rd' : 'n'} onCambiar={(v) => setServRd(v === 'rd')}
          opciones={[{ valor: 'rd', etiqueta: 'RD$' }, { valor: 'n', etiqueta: 'Citas' }]} /> });
      if (x) barras({ clave: 'medicos', titulo: 'Ingresos por médico', sub: 'Lo cobrado · los 6 primeros', icono: 'stethoscope', filas: x.medicos.map((m) => ({ k: m.k, v: m.t })), dinero: true, privado });
      if (x) barras({ clave: 'origen', titulo: 'Origen de los ingresos', sub: 'Cobrado de citas por la web o en la clínica', icono: 'globe', filas: x.origen.map((o) => ({ k: ORIGEN[o.k] ?? o.k, v: o.t })), dinero: true, privado });
      barras({ clave: 'gastos', titulo: 'Gastos por concepto', sub: 'Gastos vigentes del período', icono: 'receipt', filas: fi.d.por_concepto.map((m) => ({ k: m.k, v: m.t })), dinero: true, privado });
      if (x) barras({ clave: 'movs', titulo: 'Movimientos de cuentas', sub: 'Cajas chicas y bancos, por tipo', icono: 'arrow-left-right',
        filas: x.movimientos.map((m) => ({ k: `${m.entrada ? '↑' : '↓'} ${etqMov(m.tipo)} · ${m.origen}`, v: m.t })), dinero: true, privado });
      if (x && x.cuentas.length) t.push(<Cuentas key="cuentas" x={x} privado={privado} />);
    }
    if (verAg && ag && est) {
      t.push(
        <GraficaPanel key="estados-serie" clave="dash:x:estados-serie" titulo="Citas por estado" sub="Cada día (o semana) por estado" icono="chart-column">
          {(vista, giro) => (
            <BarrasSeries apilado vista={vista} giro={giro} etiqueta="Citas por estado" etiquetas={d.keys.map((k) => etq(k, d.rango.agrupar))}
              series={(['completada', 'confirmada', 'pendiente', 'cancelada'] as const).map((k) => ({ nombre: ESTADO_CITA[k]![0], color: `var(${ESTADO_CITA[k]![1]})`, valores: ag.citas.serie[k] }))}
              formato={(v) => `${nf(v)} citas`} etiquetaPico="Día con más citas" />
          )}
        </GraficaPanel>,
      );
      if (est.total > 0) t.push(<HuecoDona key="dona" est={est} />);
      barras({ clave: 'estudios', titulo: 'Estudios más pedidos', sub: 'Citas del período', icono: 'microscope', filas: ag.citas.estudios.map((e) => ({ k: e.k, v: e.n })), dinero: false, privado });
      barras({ clave: 'agendan', titulo: 'Cómo agendan', sub: 'Citas por canal', icono: 'calendar-plus', filas: ag.citas.origen.map((o) => ({ k: ORIGEN[o.k] ?? o.k, v: o.n })), dinero: false, privado });
    }
    return t;
  };
  return (
    <section aria-label="Explorar">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h2 className={cn(SEC_T, 'mb-0')}><Icono n="chart-pie" />Explorar</h2>
        {fi && ag && <PestanasGoo etiqueta="Área de Explorar" activa={area} onCambiar={(v) => setArea(v as Area)}
          pestanas={[{ valor: 'todo', etiqueta: 'Todo' }, { valor: 'finanzas', etiqueta: 'Finanzas' }, { valor: 'agenda', etiqueta: 'Agenda' }]} />}
      </div>
      {/* Columnas de 20 rem: tarjetas de alto distinto sin huecos (Carlos aprobó, 24-dic-2026), armadas con flex (Columnas.tsx) */}
      {!visto ? <div ref={caja} className="min-h-96" aria-busy="true" /> : <Columnas tarjetas={tarjetas()} />}
    </section>
  );
}

function Cuentas({ x, privado }: { x: NonNullable<Extract<NonNullable<DatosDash['finanzas']>, { ok: true }>['d']['explora']>; privado: boolean }) {
  const total = x.cuentas.reduce((a, c) => a + c.saldo, 0), max = Math.max(1, ...x.cuentas.map((c) => Math.abs(c.saldo)));
  return (
    <Tarjeta libre como="article" clase={MINI}>
      <h3><Icono n="landmark" />Cuentas y saldos</h3>
      <ul className={CUENTAS}>
        {x.cuentas.map((c) => (
          <li key={`${c.tipo}${c.nombre}${c.cuenta}`}>
            <Icono n={c.tipo === 'banco' ? 'landmark' : 'wallet'} />
            <span>{c.nombre}{c.cuenta && <small>{c.cuenta}</small>}</span>
            <b>{oculto(privado, moneyCorto(c.saldo))}</b>
            <i className={BARRA_CUENTA} aria-hidden="true"><svg className="block size-full"><rect className="fill-acento" width={`${((Math.abs(c.saldo) / max) * 100).toFixed(0)}%`} height="100%" /></svg></i>
          </li>
        ))}
        <li><span>Total disponible</span><b>{oculto(privado, moneyCorto(total))}</b></li>
      </ul>
      {x.borradores > 0 && <p className="m-0 flex items-center gap-1.5 text-xs text-muted-foreground [&_svg]:size-3.5 [&_svg]:text-info"><Icono n="notebook" />{x.borradores === 1 ? '1 asiento en borrador' : `${nf(x.borradores)} asientos en borrador`} por confirmar en Contabilidad</p>}
    </Tarjeta>
  );
}


/**
 * La dona es la única gráfica de Chart.js del panel (~65 KB comprimidos) y queda al final: baja recién cuando su
 * lugar está por entrar en la pantalla (M4, 24-dic-2026). Mientras, un hueco del mismo alto para que nada salte.
 */
const DonaEstados = lazy(() => import('./DonaEstados').then((m) => ({ default: m.DonaEstados })));
function HuecoDona({ est }: { est: Estados }) {
  const [ref, visto] = useAlVer<HTMLDivElement>();
  const hueco = <Tarjeta libre como="article" clase={cn(MINI, 'min-h-72')}><h3><Icono n="chart-pie" />Estado de las citas</h3></Tarjeta>;
  return <div ref={ref} className="min-w-0">{visto ? <Suspense fallback={hueco}><DonaEstados est={est} /></Suspense> : hueco}</div>;
}
