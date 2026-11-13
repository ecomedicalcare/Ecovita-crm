import type { StatsUsuarios } from '@ecovita/shared';
import { ROLES_INFO } from '@ecovita/shared';
import { Contador, Icono } from '@/kit';

/**
 * Pulso de Gestión de usuarios (gu-kpis): cuentas activas (con la barra por rol), conectados ahora, solicitudes (lleva
 * a su pestaña) y cuentas con verificación en dos pasos (con su anillo de avance).
 */
interface Props {
  s: StatsUsuarios;
  registroPublico: boolean;
  irSolicitudes: () => void;
}

export function Kpis({ s, registroPublico, irSolicitudes }: Props) {
  const pct = s.activos ? Math.round((s.con2fa / s.activos) * 100) : 0;
  const totRol = Object.values(s.porRol).reduce((a, b) => a + b, 0) || 1;
  return (
    <section className="eco-gu-kpis" aria-label="Resumen">
      <article className="ck-card eco-gu-kpi" style={{ ['--k' as string]: 'var(--ck-acc)' }}>
        <span className="eco-gu-kpi__ico"><Icono n="user-round-check" /></span>
        <div className="eco-gu-kpi__txt">
          <span className="eco-gu-kpi__lbl">Cuentas activas</span>
          <b><Contador valor={s.activos} /></b>
          <small>{s.inactivos ? `${s.inactivos} inactiva(s)` : 'ninguna inactiva'}</small>
        </div>
        <div className="eco-gu-kpi__roles" aria-hidden="true">
          {Object.entries(ROLES_INFO).map(([k, r]) =>
            s.porRol[k] ? <i key={k} title={`${r[0]}: ${s.porRol[k]}`} style={{ width: `${((s.porRol[k]! / totRol) * 100).toFixed(1)}%`, background: r[2] }} /> : null,
          )}
        </div>
      </article>
      <article className="ck-card eco-gu-kpi" style={{ ['--k' as string]: '#059669' }}>
        <span className="eco-gu-kpi__ico"><Icono n="radio" /></span>
        <div className="eco-gu-kpi__txt">
          <span className="eco-gu-kpi__lbl">Conectados ahora</span>
          <b><Contador valor={s.conectados} /></b>
          <small><span className="ck-live__dot" /> en los últimos 15 min</small>
        </div>
      </article>
      <button type="button" className="ck-card eco-gu-kpi is-link" style={{ ['--k' as string]: '#d97706' }} onClick={irSolicitudes}>
        <span className="eco-gu-kpi__ico"><Icono n="inbox" /></span>
        <span className="eco-gu-kpi__txt">
          <span className="eco-gu-kpi__lbl">Solicitudes</span>
          <b><Contador valor={s.pendientes} /></b>
          <small>{registroPublico ? 'esperando tu aprobación' : '«Solicitar acceso» está apagado'}</small>
        </span>
      </button>
      <article className="ck-card eco-gu-kpi" style={{ ['--k' as string]: '#7c3aed' }}>
        <span className="eco-gu-kpi__ico"><Icono n="smartphone" /></span>
        <div className="eco-gu-kpi__txt">
          <span className="eco-gu-kpi__lbl">Con verificación en 2 pasos</span>
          <b><Contador valor={s.con2fa} /></b>
          <small>{pct} % de las cuentas activas</small>
        </div>
        <svg className="eco-gu-kpi__ring" viewBox="0 0 36 36" aria-hidden="true">
          <circle cx="18" cy="18" r="15.5" />
          <circle className="is-fg" cx="18" cy="18" r="15.5" pathLength={100} style={{ strokeDasharray: `${pct} 100`, opacity: pct ? 1 : 0 }} />
        </svg>
      </article>
    </section>
  );
}
