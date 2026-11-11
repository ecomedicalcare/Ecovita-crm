import type { ActividadPerfil } from '@ecovita/shared';
import { Contador, Icono } from '@/kit';
import { fechaHora } from '../formato';

/**
 * «Rendimiento» de perfil.php (últimos 30 días): totales, comparación con los 30 días anteriores, barras por día, módulos
 * más usados, horas del día con la hora pico y producción clínica (solo si existen esas columnas en el CRM).
 */
const etiquetaModulo = (m: string) => m.charAt(0).toUpperCase() + m.slice(1).replace(/[_-]/g, ' ');
const diaCorto = (d: string) => new Intl.DateTimeFormat('es-DO', { day: '2-digit', month: 'short', timeZone: 'UTC' }).format(new Date(`${d}T12:00:00Z`));
const horaTxt = (h: number) => `${((h + 11) % 12) + 1}:00 ${h < 12 ? 'a. m.' : 'p. m.'}`;

export function Rendimiento({ a }: { a: ActividadPerfil }) {
  const cambio = a.prev > 0 ? Math.round(((a.acciones - a.prev) / a.prev) * 100) : null;
  const maxDia = Math.max(1, ...a.serie.map((x) => x.n));
  const maxMod = Math.max(1, ...a.modulos.map((x) => x.n));
  const maxHora = Math.max(1, ...a.horas);
  const kpis: [string, string, number, string][] = [
    ['activity', 'Acciones en 30 días', a.acciones, cambio === null ? 'Sin datos del mes anterior' : `${cambio >= 0 ? '+' : ''}${cambio}% frente a los 30 días anteriores`],
    ['calendar-days', 'Días activos', a.diasActivos, `Promedio de ${a.prom} acciones por día activo`],
    ['flame', 'Racha', a.racha, 'Días seguidos con actividad'],
    ['clock', 'Hoy', a.hoy, `Última acción: ${fechaHora(a.ultima)}`],
  ];
  const produccion: [string, string, number | null, number | null][] = [
    ['scroll-text', 'Certificados', a.certs, a.certs30],
    ['notebook-pen', 'Notas de evolución', a.notas, a.notas30],
    ['calendar-plus', 'Citas agendadas', null, a.citas30],
  ];
  const conProduccion = produccion.some(([, , t, m]) => t !== null || m !== null);

  return (
    <div className="eco-pf-pila">
      <div className="ck-grid ck-grid--4 eco-pf-kpis">
        {kpis.map(([ico, t, n, nota]) => (
          <div className="ck-card eco-pf-kpi" key={t}>
            <span className="ck-lbl"><Icono n={ico} /> {t}</span>
            <b className="eco-pf-kpi__n"><Contador valor={n} /></b>
            <span className="ck-hint">{nota}</span>
          </div>
        ))}
      </div>

      <section className="ck-card eco-pf-caja">
        <div className="eco-pf-caja__head"><h3><Icono n="chart-column" /> Actividad diaria</h3><span className="ck-hint">Últimos 30 días</span></div>
        <div className="eco-pf-barras" role="img" aria-label={`Acciones por día en los últimos 30 días: ${a.acciones} en total`}>
          {a.serie.map((x) => (
            <span key={x.d} className="eco-pf-barras__col" title={`${diaCorto(x.d)}: ${x.n} acción(es)`}>
              <i style={{ height: `${(x.n / maxDia) * 100}%` }} className={x.n ? undefined : 'is-cero'} />
            </span>
          ))}
        </div>
        <div className="eco-pf-barras__eje"><span>{diaCorto(a.serie[0]!.d)}</span><span>Hoy</span></div>
      </section>

      <div className="eco-pf-dos">
        <section className="ck-card eco-pf-caja">
          <div className="eco-pf-caja__head"><h3><Icono n="layout-grid" /> Módulos más usados</h3></div>
          {a.modulos.length === 0 ? <p className="ck-hint">Sin actividad en los últimos 30 días.</p> : (
            <ul className="eco-pf-ranking">
              {a.modulos.map((m) => (
                <li key={m.m}>
                  <span>{etiquetaModulo(m.m)}</span>
                  <i style={{ width: `${(m.n / maxMod) * 100}%` }} />
                  <b>{m.n}</b>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="ck-card eco-pf-caja">
          <div className="eco-pf-caja__head"><h3><Icono n="sun-moon" /> Horas del día</h3>{a.horaPico !== null && <span className="ck-fact">Pico: {horaTxt(a.horaPico)}</span>}</div>
          <div className="eco-pf-barras eco-pf-barras--horas" role="img" aria-label="Acciones por hora del día">
            {a.horas.map((n, h) => (
              <span key={h} className="eco-pf-barras__col" title={`${horaTxt(h)}: ${n}`}>
                <i style={{ height: `${(n / maxHora) * 100}%` }} className={h === a.horaPico ? 'is-pico' : n ? undefined : 'is-cero'} />
              </span>
            ))}
          </div>
          <div className="eco-pf-barras__eje"><span>12 a. m.</span><span>12 p. m.</span><span>11 p. m.</span></div>
        </section>
      </div>

      {conProduccion && (
        <section className="ck-card eco-pf-caja">
          <div className="eco-pf-caja__head"><h3><Icono n="stethoscope" /> Producción clínica</h3></div>
          <div className="ck-grid ck-grid--3">
            {produccion.filter(([, , t, m]) => t !== null || m !== null).map(([ico, t, total, mes]) => (
              <div key={t} className="eco-pf-prod">
                <span className="ck-lbl"><Icono n={ico} /> {t}</span>
                <b>{mes ?? 0}</b>
                <span className="ck-hint">en 30 días{total !== null ? ` · ${total} en total` : ''}</span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
