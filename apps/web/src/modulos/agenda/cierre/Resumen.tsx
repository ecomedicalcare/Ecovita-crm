import { cn } from '@/lib/utils';
import { KPIS, MET, SEL, SERIE } from './clases';
import { useEffect, useRef, useState } from 'react';
import type { Cierre } from '../api';
import { Icono, usePaleta } from '@/kit';
import { dinero, h12 } from '../util';

/**
 * Piezas del cierre de caja (agenda-cierre.js): totales que cuentan hacia arriba, la barra apilada por método (tocar un
 * método filtra), los bancos de cada método, la serie por día o por mes (tocar una barra entra a ese día o mes) y la lista
 * para elegir qué cobros entran.
 */
const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const DIA = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];
const corto = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)} M` : n >= 1e3 ? `${Math.round(n / 1e3)} mil` : String(Math.round(n)));
const QUIETO = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Número que cuenta hacia arriba desde el valor anterior. */
export function Cuenta({ v, fmt }: { v: number; fmt: (n: number) => string }) {
  const [x, setX] = useState(v);
  const prev = useRef(v);
  useEffect(() => {
    const a = prev.current; prev.current = v;
    if (QUIETO || a === v) return void setX(v);
    const t0 = performance.now(); let id = 0;
    const paso = (t: number) => { const p = Math.min(1, (t - t0) / 700); setX(a + (v - a) * (1 - (1 - p) ** 3)); if (p < 1) id = requestAnimationFrame(paso); };
    id = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(id);
  }, [v]);
  return <>{fmt(x)}</>;
}

export function Kpis({ d, montos }: { d: Cierre; montos: boolean }) {
  const dif = d.anterior ? ((d.total - d.anterior) / d.anterior) * 100 : null;
  const k = d.mejor?.k, fm = k ? new Date(`${k.length === 7 ? `${k}-01` : k}T00:00:00Z`) : null;
  return (
    <div className={KPIS.raiz} aria-live="polite">
      <div className={KPIS.total}>
        <span>Total cobrado</span><b>{d.nombres || montos ? <Cuenta v={d.total} fmt={dinero} /> : '—'}</b>
        <em>{d.n !== d.nTodos ? `Selección manual: ${d.n} de ${d.nTodos} cobros` : d.filtros.length ? `Solo ${d.filtros.join(' · ')}` : 'Lo cobrado en el período'}</em>
        {!!d.porCobrar?.n && <small className={KPIS.porCobrar}><Icono n="clock" /> Por cobrar: {d.porCobrar.n} {d.porCobrar.n === 1 ? 'cita completada' : 'citas completadas'}{d.nombres || montos ? ` · ${dinero(d.porCobrar.total)}` : ''} (no suma al total)</small>}
        {!!d.abiertos && <small className={KPIS.porCobrar}><Icono n="lock-open" /> {d.abiertos === 1 ? 'Hay 1 turno de caja abierto' : `Hay ${d.abiertos} turnos de caja abiertos`}: el cierre sale «PRELIMINAR» hasta que se cierren</small>}
        {dif != null && <small className={dif >= 0 ? KPIS.sube : KPIS.baja}><Icono n={dif >= 0 ? 'trending-up' : 'trending-down'} /> {Math.abs(Math.round(dif))}% vs. el período anterior ({dinero(d.anterior)})</small>}
      </div>
      <div><span>Cobros</span><b><Cuenta v={d.n} fmt={(n) => String(Math.round(n))} /></b></div>
      <div><span>Pacientes</span><b><Cuenta v={d.pacientes} fmt={(n) => String(Math.round(n))} /></b></div>
      <div><span>{d.porMes ? 'Mejor mes' : 'Mejor día'}</span><b>{!d.mejor || !fm ? '—' : d.porMes ? `${MES[fm.getUTCMonth()]} · ${corto(d.mejor.total)}` : d.p === 'dia' ? corto(d.mejor.total) : `${fm.getUTCDate()} ${MES[fm.getUTCMonth()]} · ${corto(d.mejor.total)}`}</b></div>
    </div>
  );
}

export function Metodos({ d, montos, metodo, filtrar }: { d: Cierre; montos: boolean; metodo: number; filtrar: (id: number) => void }) {
  // Colores de las series de Personalizar › Gráficos (GRA-002): siguen la paleta elegida, en claro y oscuro
  const { series } = usePaleta();
  const conRd = d.nombres || montos;
  const pac = (n: number) => `${n} paciente${n === 1 ? '' : 's'}`;
  return (
    <div className={MET.raiz}>
      <div className={MET.barra} aria-hidden="true">
        {d.total ? d.metodos.map((m, i) => <i key={m.nombre} style={{ flexGrow: m.total, ['--c' as string]: series[i % series.length], ['--i' as string]: i }} />) : <i className="is-vacio" />}
      </div>
      <ul className={MET.leyenda}>
        {!d.metodos.length && <li className={MET.vacio}><Icono n="receipt" /> Nada facturado en este período</li>}
        {d.metodos.map((m, i) => (
          <li key={m.nombre}>
            <button type="button" style={{ ['--c' as string]: series[i % series.length] }} aria-pressed={metodo === m.id} title={`Ver solo ${m.nombre}`} onClick={() => filtrar(metodo === m.id ? 0 : m.id)}>
              <i /><span>{m.nombre}</span>{conRd ? <b>{dinero(m.total)}</b> : <b>{pac(m.pac)}</b>}
              <em>{d.nombres ? `${m.n} · ` : conRd ? `${pac(m.pac)} · ` : ''}{d.total ? Math.round((m.total * 100) / d.total) : 0}%</em>
            </button>
            {m.bancos.length > 0 && (
              <ul className={MET.partes} aria-label={`Bancos de ${m.nombre}`}>
                {m.bancos.map((b) => <li key={b.nombre} style={{ ['--w' as string]: m.total ? (b.total / m.total).toFixed(3) : 0 }}><span><Icono n="landmark" /> {b.nombre} <small>({d.nombres ? b.n : pac(b.pac)})</small></span>{conRd && <b>{dinero(b.total)}</b>}<i /></li>)}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Serie({ d, entrar }: { d: Cierre; entrar: (k: string) => void }) {
  if (d.serie.length < 2) return null;
  const max = Math.max(1, ...d.serie.map((s) => s.total));
  return (
    <div className={SERIE.raiz(d.serie.length > 14)} aria-label="Facturado por día o por mes">
      {d.serie.map((s, i) => {
        const f = new Date(`${s.k.length === 7 ? `${s.k}-01` : s.k}T00:00:00Z`);
        const etq = d.porMes ? MES[f.getUTCMonth()] : d.serie.length <= 7 ? `${DIA[f.getUTCDay()]} ${f.getUTCDate()}` : String(f.getUTCDate());
        const tit = `${d.porMes ? `${MES[f.getUTCMonth()]} ${f.getUTCFullYear()}` : f.toLocaleDateString('es-DO', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'short' })}: ${dinero(s.total)} (${s.n} ${s.n === 1 ? 'cita' : 'citas'})`;
        return <button key={s.k} type="button" className={SERIE.dia(!s.total)} title={tit} aria-label={tit} onClick={() => entrar(s.k)} style={{ ['--i' as string]: Math.min(i, 24) }}>
          <i style={{ ['--h' as string]: (s.total / max).toFixed(3) }} /><span>{etq}</span></button>;
      })}
    </div>
  );
}

export function Elegir({ d, fuera, poner }: { d: Cierre; fuera: number[]; poner: (ids: number[]) => void }) {
  const y = d.cobros.length, x = d.cobros.filter((c) => !fuera.includes(c.id)).length;
  const alternar = (id: number) => poner(fuera.includes(id) ? fuera.filter((v) => v !== id) : [...fuera, id]);
  return (
    <div className={SEL.raiz}>
      <div className={SEL.cabeza}>
        <span className={SEL.cuenta}><Icono n="list-checks" /> <b>{y ? `${x} de ${y}` : '0'}</b> {y === 1 ? 'cobro' : 'cobros'}</span>
        <span className={SEL.acciones} role="group" aria-label="Marcar"><button type="button" onClick={() => poner([])}>Todos</button><button type="button" onClick={() => poner(d.cobros.map((c) => c.id))}>Ninguno</button></span>
      </div>
      <ul className={SEL.lista} role="group" aria-label="Cobros del período">
        {d.cobros.map((c, i) => {
          const dentro = !fuera.includes(c.id);
          return (
            <li key={c.id} className={SEL.item(dentro)} style={{ ['--i' as string]: Math.min(i, 12) }}><label>
              <input type="checkbox" checked={dentro} onChange={() => alternar(c.id)} />
              <span className={SEL.texto}><span className={SEL.nombre}>{c.nombre ?? `Paciente ${i + 1}`}</span><small><Icono n="wallet" /> {c.metodo}{c.banco ? ` · ${c.banco}` : ''}{c.monto < 0 ? ' · Anulación o devolución' : ''}</small></span>
              <span className={SEL.monto}><b>{dinero(c.monto)}</b><time>{d.p !== 'dia' ? `${c.f.slice(8, 10)}/${c.f.slice(5, 7)} · ` : ''}{h12(c.f.slice(11, 16))}</time></span>
            </label></li>
          );
        })}
      </ul>
      <p className={cn('m-0 text-xs text-muted-foreground', SEL.nota)}>Lo que desmarques sale del total, del ticket, de la carta y de la impresión. No cambia nada en la cita, la factura ni Contabilidad.</p>
    </div>
  );
}
