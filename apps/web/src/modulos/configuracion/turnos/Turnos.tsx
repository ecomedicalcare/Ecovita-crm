import { useEffect, useState } from 'react';
import type { DatosTurnos } from '@ecovita/shared';
import { Icono, PestanasGoo } from '@/kit';
import { Pantalla, Voz } from './PantallaVoz';
import { Conexion, Ticket } from './TicketConexion';
import type { BorradorTv } from './useBorradorTv';
import './turnos.css';

/**
 * Pantalla de turnos (TV o tablet de la sala de espera) dentro de Horarios, como en el CRM: el estado de un vistazo
 * (enlace, voz, ticket) y las 4 pestañas Pantalla · Llamado y voz · Ticket de turno · Conexión.
 */
export function Turnos({ t, d }: { t: BorradorTv; d: DatosTurnos }) {
  const [pest, setPest] = useState('pantalla');
  const [logo, setLogo] = useState(d.logo), [token, setToken] = useState(d.token);
  useEffect(() => { setLogo(d.logo); setToken(d.token); }, [d]);
  if (!t.aj) return null;
  const dd = { ...d, token };
  return (
    <>
      <div className="cfg-tv-estado">
        <span className={token ? 'is-on' : ''}><Icono n="link" /> {token ? 'Enlace activo' : 'Sin enlace'}</span>
        <span className={t.aj.tv_voz ? 'is-on' : ''}><Icono n="volume-2" /> Voz {t.aj.tv_voz ? 'activa' : 'apagada'}</span>
        <span className={t.aj.tv_ticket_auto ? 'is-on' : ''}><Icono n="printer" /> Ticket {t.aj.tv_ticket_auto ? 'automático' : 'manual'}</span>
      </div>
      <PestanasGoo etiqueta="Pantalla de turnos" activa={pest} onCambiar={setPest} pestanas={[
        { valor: 'pantalla', etiqueta: 'Pantalla', icono: 'monitor' }, { valor: 'voz', etiqueta: 'Llamado y voz', icono: 'megaphone' },
        { valor: 'ticket', etiqueta: 'Ticket de turno', icono: 'printer' }, { valor: 'conexion', etiqueta: 'Conexión', icono: 'link' }]} />
      {pest === 'pantalla' && <Pantalla t={t} d={dd} logo={logo} setLogo={setLogo} />}
      {pest === 'voz' && <Voz t={t} d={dd} logo={logo} setLogo={setLogo} />}
      {pest === 'ticket' && <Ticket t={t} d={dd} />}
      {pest === 'conexion' && <Conexion d={dd} onToken={setToken} />}
    </>
  );
}
