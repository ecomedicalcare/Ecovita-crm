import type { StatsUsuarios } from '@ecovita/shared';
import { ROLES_INFO } from '@ecovita/shared';
import { TarjetaCifra, nf } from '@/kit';

/**
 * Pulso de Gestión de usuarios (gu-kpis) con las tarjetas de cifra del kit: cuentas activas (con la barra por rol),
 * conectados ahora, solicitudes (lleva a su pestaña) y cuentas con verificación en dos pasos (con su medidor de avance).
 */
interface Props {
  s: StatsUsuarios;
  registroPublico: boolean;
  irSolicitudes: () => void;
}

export function Kpis({ s, registroPublico, irSolicitudes }: Props) {
  const pct = s.activos ? Math.round((s.con2fa / s.activos) * 100) : 0;
  const totRol = Object.values(s.porRol).reduce((a, b) => a + b, 0) || 1;
  const roles = Object.entries(ROLES_INFO).filter(([k]) => s.porRol[k]);
  return (
    <section className="flex flex-wrap items-stretch gap-2" aria-label="Resumen">
      <TarjetaCifra c={{ icono: 'user-round-check', etiqueta: 'Cuentas activas', valor: nf(s.activos), nota: s.inactivos ? `${s.inactivos} inactiva(s)` : 'ninguna inactiva' }}>
        {roles.length > 0 && (
          <span className="flex h-1.5 overflow-hidden rounded-full bg-muted" role="img" aria-label={roles.map(([k, r]) => `${r[0]}: ${s.porRol[k]}`).join(', ')}>
            {roles.map(([k, r]) => <i key={k} title={`${r[0]}: ${s.porRol[k]}`} className="block h-full bg-k" style={{ width: `${((s.porRol[k]! / totRol) * 100).toFixed(1)}%`, ['--k' as string]: r[2] }} />)}
          </span>
        )}
      </TarjetaCifra>
      <TarjetaCifra c={{ icono: 'radio', etiqueta: 'Conectados ahora', valor: nf(s.conectados), nota: 'en los últimos 15 min' }} />
      <TarjetaCifra c={{ icono: 'inbox', etiqueta: 'Solicitudes', valor: nf(s.pendientes), onClick: irSolicitudes, titulo: 'Ver las solicitudes de acceso',
        nota: registroPublico ? 'esperando tu aprobación' : '«Solicitar acceso» está apagado', cambio: s.pendientes ? { texto: 'por revisar', tono: 'aviso' } : undefined }} />
      <TarjetaCifra c={{ icono: 'smartphone', etiqueta: 'Con verificación en 2 pasos', valor: nf(s.con2fa), nota: `${pct} % de las cuentas activas`,
        grafico: { tipo: 'medidor', valor: s.con2fa, total: Math.max(1, s.activos) } }} />
    </section>
  );
}
