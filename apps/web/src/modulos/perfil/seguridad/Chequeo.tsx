import type { DatosPerfil } from '@ecovita/shared';
import { Icono } from '@/kit';

/**
 * Chequeo de seguridad de perfil.php (puntaje de 0 a 100): verificación en dos pasos 35, contraseña al día 25, códigos de
 * respaldo (3 o más) 15, sin intentos sospechosos en 7 días 15, sesiones bajo control (3 o menos) 10.
 * 85 o más = Excelente · 60 o más = Mejorable · menos = En riesgo.
 */
export function chequeo(d: DatosPerfil) {
  const s = d.seguridad;
  const items = [
    { ok: s.dosPasos, peso: 35, ico: 'smartphone', titulo: 'Verificación en dos pasos',
      txt: s.dosPasos ? 'Activa: además de la contraseña se pide un código.' : s.exigido ? 'Obligatoria para este rol y aún no configurada.' : 'Inactiva. Es la mejor protección contra contraseñas robadas.' },
    { ok: s.pwdDias <= s.pwdLimite, peso: 25, ico: 'key-round', titulo: 'Contraseña al día',
      txt: s.pwdDias === 0 ? 'Cambiada hoy.' : `Cambiada hace ${s.pwdDias} día(s)${s.pwdDias > s.pwdLimite ? ' — conviene renovarla.' : '.'}` },
    { ok: s.dosPasos && s.respaldo >= 3, peso: 15, ico: 'life-buoy', titulo: 'Códigos de respaldo',
      txt: s.dosPasos ? `Quedan ${s.respaldo} de 10.${s.respaldo < 3 ? ' Genera nuevos.' : ''}` : 'Se generan al activar la verificación en dos pasos.' },
    { ok: s.fallos7d === 0 && !s.bloqueada, peso: 15, ico: 'shield-alert', titulo: 'Sin intentos sospechosos',
      txt: s.bloqueada ? 'La cuenta está bloqueada por intentos fallidos.' : s.fallos7d ? `${s.fallos7d} intento(s) fallido(s) en los últimos 7 días.` : 'Ningún intento fallido en 7 días.' },
    { ok: s.sesiones <= 3, peso: 10, ico: 'monitor-smartphone', titulo: 'Sesiones bajo control',
      txt: `${s.sesiones} sesión(es) abierta(s)${s.sesiones > 3 ? ' — cierra las que no reconozcas.' : '.'}` },
  ];
  const puntaje = items.reduce((t, c) => t + (c.ok ? c.peso : 0), 0);
  const nivel = puntaje >= 85 ? (['ok', 'Excelente'] as const) : puntaje >= 60 ? (['warn', 'Mejorable'] as const) : (['err', 'En riesgo'] as const);
  return { items, puntaje, nivel };
}

export function Chequeo({ d }: { d: DatosPerfil }) {
  const { items, puntaje, nivel } = chequeo(d);
  return (
    <section className={`ck-card eco-pf-chequeo is-${nivel[0]}`}>
      <div className="eco-pf-anillo" style={{ ['--p' as string]: puntaje }} role="img" aria-label={`Puntaje de seguridad ${puntaje} de 100`}>
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <circle className="eco-pf-anillo__bg" cx="60" cy="60" r="52" />
          <circle className="eco-pf-anillo__fg" cx="60" cy="60" r="52" pathLength={100} />
        </svg>
        <div className="eco-pf-anillo__n">
          <b>{puntaje}</b>
          <small>{nivel[1]}</small>
        </div>
      </div>
      <div className="eco-pf-chequeo__cuerpo">
        <h3>
          <Icono n="shield-check" /> Chequeo de seguridad
        </h3>
        <p className="ck-hint">Así de protegida está tu cuenta. Cada punto pendiente es un paso concreto.</p>
        <ul className="eco-pf-checks">
          {items.map((c) => (
            <li key={c.titulo} className={c.ok ? 'is-ok' : 'is-pend'}>
              <span className="eco-pf-checks__ico">
                <Icono n={c.ok ? 'circle-check' : c.ico} />
              </span>
              <span>
                <b>{c.titulo}</b>
                <small>{c.txt}</small>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
