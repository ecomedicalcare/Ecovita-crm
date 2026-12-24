import { useState } from 'react';
import type { DatosDash, Estados } from '@ecovita/shared';
import { Alternar, Icono, PestanasGoo, moneyCorto, nf, Tarjeta } from '@/kit';
import { BarrasSeries } from '@/kit/graficas';
import { Grafica } from '@/kit/graficas/Grafica';
import { FalloBloque } from './Estados';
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
// Colores semánticos del kit (siguen claro y oscuro); la dona los lee ya resueltos porque Chart.js pinta en canvas.
const ESTADO_CITA: Record<string, [string, string]> = {
  pendiente: ['Pendientes', '--ck-warn'], confirmada: ['Confirmadas', '--ck-info'], completada: ['Completadas', '--ck-ok'], cancelada: ['Canceladas', '--ck-danger'],
  no_show: ['No asistió', '--ck-muted'], otros: ['Otros', '--ck-line'],
};
const resuelto = (v: string) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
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
  const fi = d.finanzas, ag = d.agenda?.ok ? d.agenda.d : null, x = fi?.ok ? fi.d.explora : null;
  if (!fi && !ag) return null;
  const verFi = area !== 'agenda' && !!fi, verAg = area !== 'finanzas' && !!ag;
  const est = ag?.citas.estados;
  return (
    <section aria-label="Explorar">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <h2 className={cn(SEC_T, 'mb-0')}><Icono n="chart-pie" />Explorar</h2>
        {fi && ag && <PestanasGoo etiqueta="Área de Explorar" activa={area} onCambiar={(v) => setArea(v as Area)}
          pestanas={[{ valor: 'todo', etiqueta: 'Todo' }, { valor: 'finanzas', etiqueta: 'Finanzas' }, { valor: 'agenda', etiqueta: 'Agenda' }]} />}
      </div>
      <div className="grid grid-cols-explora items-start gap-3">
        {verFi && fi && !fi.ok && <FalloBloque titulo="Dinero" error={fi.error} />}
        {verFi && fi?.ok && <>
          <Barras clave="metodos" titulo="Métodos de pago" sub="Lo cobrado en el período" icono="credit-card" filas={fi.d.metodos.map((m) => ({ k: m.k, v: m.t }))} dinero privado={privado} />
          <Barras clave="servicios" titulo="Servicios estrella" sub={servRd ? 'Lo cobrado por servicio' : 'Veces que se cobró cada servicio'} icono="star"
            filas={fi.d.servicios.map((m) => ({ k: m.k, v: servRd ? m.t : m.n })).sort((a, b) => b.v - a.v)} dinero={servRd} privado={privado}
            extra={<Alternar etiqueta="Servicios estrella en" valor={servRd ? 'rd' : 'n'} onCambiar={(v) => setServRd(v === 'rd')}
              opciones={[{ valor: 'rd', etiqueta: 'RD$' }, { valor: 'n', etiqueta: 'Citas' }]} />} />
          {x && <Barras clave="medicos" titulo="Ingresos por médico" sub="Lo cobrado · los 6 primeros" icono="stethoscope" filas={x.medicos.map((m) => ({ k: m.k, v: m.t }))} dinero privado={privado} />}
          {x && <Barras clave="origen" titulo="Origen de los ingresos" sub="Cobrado de citas por la web o en la clínica" icono="globe" filas={x.origen.map((o) => ({ k: ORIGEN[o.k] ?? o.k, v: o.t }))} dinero privado={privado} />}
          <Barras clave="gastos" titulo="Gastos por concepto" sub="Egresos vigentes del período" icono="receipt" filas={fi.d.por_concepto.map((m) => ({ k: m.k, v: m.t }))} dinero privado={privado} />
          {x && <Barras clave="movs" titulo="Movimientos de cuentas" sub="Cajas chicas y bancos, por tipo" icono="arrow-left-right"
            filas={x.movimientos.map((m) => ({ k: `${m.entrada ? '↑' : '↓'} ${etqMov(m.tipo)} · ${m.origen}`, v: m.t }))} dinero privado={privado} />}
          {x && !!x.cuentas.length && <Cuentas x={x} privado={privado} />}
        </>}
        {verAg && ag && est && <>
          <GraficaPanel clave="dash:x:estados-serie" titulo="Citas por estado" sub="Cada día (o semana) por estado" icono="chart-column">
            {(vista, giro) => (
              <BarrasSeries apilado vista={vista} giro={giro} etiqueta="Citas por estado" etiquetas={d.keys.map((k) => etq(k, d.rango.agrupar))}
                series={(['completada', 'confirmada', 'pendiente', 'cancelada'] as const).map((k) => ({ nombre: ESTADO_CITA[k]![0], color: `var(${ESTADO_CITA[k]![1]})`, valores: ag.citas.serie[k] }))}
                formato={(v) => `${nf(v)} citas`} etiquetaPico="Día con más citas" />
            )}
          </GraficaPanel>
          {est.total > 0 && <DonaEstados est={est} />}
          <Barras clave="estudios" titulo="Estudios más pedidos" sub="Citas del período" icono="microscope" filas={ag.citas.estudios.map((e) => ({ k: e.k, v: e.n }))} dinero={false} privado={privado} />
          <Barras clave="agendan" titulo="Cómo agendan" sub="Citas por canal" icono="calendar-plus" filas={ag.citas.origen.map((o) => ({ k: ORIGEN[o.k] ?? o.k, v: o.n }))} dinero={false} privado={privado} />
        </>}
      </div>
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
            <svg className={BARRA_CUENTA} aria-hidden="true"><rect className="fill-acento" width={`${((Math.abs(c.saldo) / max) * 100).toFixed(0)}%`} height="100%" /></svg>
          </li>
        ))}
        <li><span>Total disponible</span><b>{oculto(privado, moneyCorto(total))}</b></li>
      </ul>
      {x.borradores > 0 && <p className="m-0 flex items-center gap-1.5 text-xs text-muted-foreground [&_svg]:size-3.5 [&_svg]:text-info"><Icono n="notebook" />{x.borradores === 1 ? '1 asiento en borrador' : `${nf(x.borradores)} asientos en borrador`} por confirmar en Contabilidad</p>}
    </Tarjeta>
  );
}

/** Dona «Estado de las citas»: solo los estados con citas, para que la leyenda no liste partes vacías (M2, 24-dic). */
function DonaEstados({ est }: { est: Estados }) {
  const partes = Object.entries(ESTADO_CITA).map(([k, [n, c]]) => ({ n, c, v: est[k as keyof Estados] ?? 0 })).filter((p) => p.v > 0);
  return (
    <Tarjeta libre como="article" clase={MINI}>
      <h3><Icono n="chart-pie" />Estado de las citas</h3>
      <Grafica alto={220} etiqueta={`Estado de las citas: ${partes.map((p) => `${p.n} ${p.v}`).join(', ')}`}
        cfg={() => ({ type: 'doughnut', data: { labels: partes.map((p) => p.n),
          datasets: [{ data: partes.map((p) => p.v), backgroundColor: partes.map((p) => resuelto(p.c)), borderWidth: 0 }] },
          options: { cutout: '64%', plugins: { legend: { position: 'bottom', labels: { boxWidth: 10, font: { size: 12 } } } } } })} />
    </Tarjeta>
  );
}
