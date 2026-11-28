import { Icono } from '@/kit';

/**
 * Capa «Explorar» y «Tus módulos» (plan §1). Explorar: métodos, servicios, médicos y origen, a demanda. Tus módulos:
 * fila deslizable con scroll snap (en el PHP era un carrusel 3D que giraba solo; aquí no se mueve solo: WCAG 2.2.2).
 * Tocar una tarjeta abre su detalle con las gráficas del módulo, como el PHP.
 */
const SERVICIOS = [['Sonografía', 148], ['Doppler', 96], ['EKG', 71], ['Consulta', 58], ['Holter', 22]] as const;
const MODULOS: { t: string; i: string; v: string; l: string; resto: [string, string][] }[] = [
  { t: 'PACS', i: 'monitor', v: '23', l: 'Estudios hoy', resto: [['Sin informe', '4'], ['Urgentes', '1'], ['Tiempo de informe', '19 h']] },
  { t: 'Pacientes', i: 'users', v: '1,284', l: 'Activos', resto: [['Nuevos del mes', '64'], ['Recurrentes', '71 %']] },
  { t: 'Certificados', i: 'badge-check', v: '12', l: 'Emitidos hoy', resto: [['Vencen en 15 días', '5'], ['Vencidos', '2']] },
  { t: 'Inventario', i: 'package', v: '3', l: 'Bajo el mínimo', resto: [['Por vencer', '2'], ['Agotados', '0']] },
  { t: 'Notas de evolución', i: 'activity', v: '31', l: 'En el período', resto: [['Borradores', '3']] },
];

export function Explorar({ privado }: { privado: boolean }) {
  const max = SERVICIOS[0][1];
  return (
    <section className="bd-explora" aria-label="Explorar">
      <h2 className="bd-sec__t"><Icono n="chart-pie" />Explorar</h2>
      <div className="bd-explora__grid">
        <article className="ck-card bd-mini">
          <h3>Servicios estrella</h3>
          <ul className="bd-hbar">
            {SERVICIOS.map(([n, v]) => (
              <li key={n}><span>{n}</span><i style={{ ['--w' as string]: (v / max).toFixed(2) }} /><b>{v}</b></li>
            ))}
          </ul>
          <small className="bd-mini__n">Barras horizontales: también llevan 2D · 3D (dash-1).</small>
        </article>
        <article className="ck-card bd-mini">
          <h3>Métodos de pago</h3>
          <ul className="bd-hbar is-dinero">
            {[['Efectivo', 0.41], ['Tarjeta', 0.33], ['Transferencia', 0.18], ['ARS', 0.08]].map(([n, p]) => (
              <li key={n as string}><span>{n}</span><i style={{ ['--w' as string]: String(p) }} /><b>{privado ? '••' : `${Math.round((p as number) * 100)} %`}</b></li>
            ))}
          </ul>
        </article>
        <article className="ck-card bd-mini">
          <h3>¿Qué cambió en los ingresos?</h3>
          <ul className="bd-cascada">
            <li><span>Octubre</span><b>{privado ? '••••' : 'RD$ 438k'}</b></li>
            <li className="is-mas"><span>+ 24 citas más</span><b>{privado ? '••' : '+ 52k'}</b></li>
            <li className="is-mas"><span>+ ticket mayor</span><b>{privado ? '••' : '+ 9k'}</b></li>
            <li className="is-menos"><span>− glosas de ARS</span><b>{privado ? '••' : '− 13k'}</b></li>
            <li className="is-total"><span>Noviembre</span><b>{privado ? '••••' : 'RD$ 486k'}</b></li>
          </ul>
        </article>
      </div>
    </section>
  );
}

export function TusModulos({ primero }: { primero: string[] }) {
  const orden = [...MODULOS].sort((a, b) => (primero.indexOf(a.t) + 1 || 99) - (primero.indexOf(b.t) + 1 || 99));
  return (
    <section className="bd-mods" aria-label="Tus módulos">
      <h2 className="bd-sec__t"><Icono n="layout-dashboard" />Tus módulos</h2>
      <div className="bd-mods__fila">
        {orden.map((x) => (
          <button key={x.t} type="button" className="ck-card bd-mod" aria-label={`Ver el detalle de ${x.t}`}>
            <span className="bd-mod__cab"><Icono n={x.i} /><b>{x.t}</b><Icono n="arrow-right" /></span>
            <span className="bd-mod__v"><b>{x.v}</b><small>{x.l}</small></span>
            <span className="bd-mod__resto">{x.resto.map(([l, v]) => <span key={l}>{l}<b>{v}</b></span>)}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
