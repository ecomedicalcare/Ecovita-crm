import type { DatosPerfil } from '@ecovita/shared';
import { Icono, Tarjeta } from '@/kit';
import { cn } from '@/lib/utils';

/** Color del anillo y de la palabra según el nivel. */
const TRAZO = { ok: 'stroke-ok', warn: 'stroke-aviso', err: 'stroke-destructive' } as const;
const LETRA = { ok: 'text-ok-texto', warn: 'text-aviso-texto', err: 'text-destructive-texto' } as const;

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
    <Tarjeta libre clase="flex flex-wrap items-center gap-6 p-6 max-sm:p-4">
      <div className="relative size-30 flex-none" role="img" aria-label={`Puntaje de seguridad ${puntaje} de 100`}>
        <svg viewBox="0 0 120 120" aria-hidden="true" className="size-full -rotate-90">
          <circle className="fill-none stroke-muted stroke-10" cx="60" cy="60" r="52" />
          <circle className={cn('fill-none stroke-10 transition-all duration-1000 ease-out motion-reduce:transition-none', TRAZO[nivel[0]])} strokeLinecap="round" strokeDasharray={`${puntaje} 100`}
            cx="60" cy="60" r="52" pathLength={100} />
        </svg>
        <div className="absolute inset-0 grid place-content-center text-center">
          <b className="text-3xl leading-none font-extrabold text-foreground">{puntaje}</b>
          <small className={cn('mt-1 text-xs font-bold', LETRA[nivel[0]])}>{nivel[1]}</small>
        </div>
      </div>
      <div className="min-w-0 flex-1 basis-60">
        <h3 className="m-0 flex items-center gap-2 text-base font-extrabold text-foreground [&_svg]:size-4">
          <Icono n="shield-check" /> Chequeo de seguridad
        </h3>
        <p className="m-0 mt-0.5 text-xs text-muted-foreground">Así de protegida está tu cuenta. Cada punto pendiente es un paso concreto.</p>
        <ul className="mt-4 mb-0 grid list-none grid-cols-perfil-checks gap-2 p-0">
          {items.map((c) => (
            <li key={c.titulo} className="flex items-start gap-2 text-sm">
              <Icono n={c.ok ? 'circle-check' : c.ico} className={cn('mt-0.5 size-4 flex-none', c.ok ? 'text-ok-texto' : 'text-aviso-texto')} />
              <span className="min-w-0">
                <b className="block text-foreground">{c.titulo}</b>
                <small className="text-xs text-muted-foreground">{c.txt}</small>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </Tarjeta>
  );
}
