import { useEffect, useState } from 'react';
import { CajaIcono } from '@/components/ecognia/Insignias';
import { Boton, Interruptor, toast } from '@/kit';
import { ErrorApi } from '@/lib/api';
import { activarPush, desactivarPush, estadoPush, type EstadoPush } from '../../avisos/push';

/**
 * Por dónde llegan los avisos (av-2): correo, notificación en este celular y WhatsApp (solo lo urgente y el cierre del día,
 * porque cada mensaje se cobra). El interruptor dice
 * si la persona los quiere por ese canal; el botón del celular activa este equipo (cada celular se activa una vez).
 */
const TEXTO: Record<EstadoPush, string> = {
  activo: 'Activa en este equipo', inactivo: 'Sin activar en este equipo', bloqueado: 'Bloqueada en el navegador: permítela en sus ajustes',
  'no-soportado': 'Este navegador no las recibe', 'instalar-iphone': 'En iPhone, primero agrega Ecognia a la pantalla de inicio (Compartir › Agregar a inicio)',
};

export function Canales({ correo, push, whatsapp, onCorreo, onPush, onWhatsapp, direccion, telefono }: {
  correo: boolean; push: boolean; whatsapp: boolean; onCorreo: (v: boolean) => void; onPush: (v: boolean) => void; onWhatsapp: (v: boolean) => void;
  direccion: string; telefono: string;
}) {
  const [estado, setEstado] = useState<EstadoPush | null>(null), [ocupado, setOcupado] = useState(false);
  useEffect(() => { void estadoPush().then(setEstado).catch(() => setEstado('no-soportado')); }, []);
  const cambiar = async (activar: boolean) => {
    setOcupado(true);
    try {
      const e = activar ? await activarPush() : await desactivarPush();
      setEstado(e);
      if (e === 'activo') { onPush(true); toast('ok', 'Listo: este celular recibirá tus avisos.'); }
      if (e === 'bloqueado') toast('warn', 'El navegador bloqueó las notificaciones. Permítelas en sus ajustes y vuelve a intentarlo.');
    } catch (x) { toast('error', x instanceof ErrorApi ? x.message : 'No se pudo activar la notificación en este equipo.'); }
    setOcupado(false);
  };
  const fila = 'flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 border-b border-dashed border-border py-4 last:border-b-0';
  const txt = 'grid min-w-0 flex-1 basis-48 gap-1 [&>b]:text-sm [&>b]:text-foreground [&>small]:text-xs [&>small]:text-muted-foreground [&>small]:wrap-anywhere';
  return (
    <ul className="m-0 grid list-none p-0" aria-label="Por dónde llegan">
      <li className={fila}>
        <CajaIcono icono="mail" />
        <div className={txt}><b>Correo</b><small>{direccion || 'Agrega tu correo en Mis datos'}</small></div>
        <Interruptor checked={correo} onChange={(e) => onCorreo(e.target.checked)} aria-label="Recibir por correo" />
      </li>
      <li className={fila}>
        <CajaIcono icono="smartphone" />
        <div className={txt}><b>Notificación en el celular</b><small>{estado ? TEXTO[estado] : 'Revisando este equipo…'}</small></div>
        {estado === 'inactivo' && <Boton variante="ghost" icono="bell-ring" ocupado={ocupado} onClick={() => void cambiar(true)}>Activar en este equipo</Boton>}
        {estado === 'activo' && <Boton variante="ghost" icono="bell-off" ocupado={ocupado} onClick={() => void cambiar(false)}>Quitar de este equipo</Boton>}
        <Interruptor checked={push} onChange={(e) => onPush(e.target.checked)} aria-label="Recibir en el celular" />
      </li>
      <li className={fila}>
        <CajaIcono icono="message-circle" />
        <div className={txt}><b>WhatsApp</b><small>{telefono ? `Al ${telefono}, solo lo urgente y el cierre del día` : 'Agrega tu teléfono en Mis datos'}</small></div>
        <Interruptor checked={whatsapp} disabled={!telefono} onChange={(e) => onWhatsapp(e.target.checked)} aria-label="Recibir por WhatsApp" />
      </li>
    </ul>
  );
}
