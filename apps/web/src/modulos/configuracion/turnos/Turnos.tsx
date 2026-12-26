import { useEffect, useState } from 'react';
import type { DatosTurnos } from '@ecovita/shared';
import { Icono, PestanasGoo } from '@/kit';
import { Pantalla, Voz } from './PantallaVoz';
import { Conexion, Ticket } from './TicketConexion';
import type { BorradorTv } from './useBorradorTv';
import { Insignia } from '@/components/ecognia/Insignias';

/**
 * Pantalla de turnos (TV o tablet de la sala de espera) dentro de Horarios, como en el CRM: el estado de un vistazo
 * (enlace, voz, ticket) y las 4 pestañas Pantalla · Llamado y voz · Ticket de turno · Conexión.
 */
export function Turnos({ t, d }: { t: BorradorTv; d: DatosTurnos }) {
  const [pest, setPest] = useState('pantalla');
  const logo = d.logo, [token, setToken] = useState(d.token);
  useEffect(() => { setToken(d.token); }, [d]);
  if (!t.aj) return null;
  const dd = { ...d, token };
  return (
    <>
      <div className="flex flex-wrap gap-2">
        <Insignia tono={token ? 'ok' : 'neutro'} icono="link">{token ? 'Enlace activo' : 'Sin enlace'}</Insignia>
        <Insignia tono={t.aj.tv_voz ? 'ok' : 'neutro'} icono="volume-2">Voz {t.aj.tv_voz ? 'activa' : 'apagada'}</Insignia>
        <Insignia tono={t.aj.tv_ticket_auto ? 'ok' : 'neutro'} icono="printer">Ticket {t.aj.tv_ticket_auto ? 'automático' : 'manual'}</Insignia>
      </div>
      <PestanasGoo etiqueta="Pantalla de turnos" activa={pest} onCambiar={setPest} pestanas={[
        { valor: 'pantalla', etiqueta: 'Pantalla', icono: 'monitor' }, { valor: 'voz', etiqueta: 'Llamado y voz', icono: 'megaphone' },
        { valor: 'ticket', etiqueta: 'Ticket de turno', icono: 'printer' }, { valor: 'conexion', etiqueta: 'Conexión', icono: 'link' }]} />
      {pest === 'pantalla' && <Pantalla t={t} d={dd} logo={logo} />}
      {pest === 'voz' && <Voz t={t} d={dd} logo={logo} />}
      {pest === 'ticket' && <Ticket t={t} d={dd} />}
      {pest === 'conexion' && <Conexion d={dd} onToken={setToken} />}
    </>
  );
}
