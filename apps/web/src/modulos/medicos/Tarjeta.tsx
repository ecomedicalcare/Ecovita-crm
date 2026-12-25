import { useNavigate } from 'react-router-dom';
import type { FilaMedico, PermisosMedicos } from '@ecovita/shared';
import { Boton, BotonIcono, Tarjeta as Caja, nf } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { cn } from '@/lib/utils';
import { menuMedico } from './acciones';
import { Avatar } from './piezas';

/** Tarjeta del directorio: foto, especialidad, licencias, números y estado de firma, sello y usuario. */
export function Tarjeta({ m, perm, editar, cambio }: { m: FilaMedico; perm: PermisosMedicos; editar: () => void; cambio: () => void }) {
  const ir = useNavigate();
  const abrir = () => ir(`/medicos/${m.id}`);
  const lic = [m.exequatur && `Exeq. ${m.exequatur}`, m.cmd && `CMD ${m.cmd}`].filter(Boolean).join(' · ');
  return (
    <Caja libre como="article" clase={cn('flex min-w-0 flex-col gap-4 p-4', !m.activo && 'opacity-75', m.esMio && 'ring-2 ring-primary/50')}>
      <div className="flex items-start gap-3">
        <Avatar foto={m.foto} nombre={m.nombreCompleto} sexo={m.sexo} />
        <button type="button" className="flex min-w-0 flex-1 cursor-pointer flex-col gap-0.5 border-0 bg-transparent p-0 text-left text-foreground focus-visible:rounded-md focus-visible:outline-2 focus-visible:outline-ring"
          onClick={abrir}>
          <b className="text-base break-words">{m.nombreCompleto}</b>
          <small className="text-xs text-muted-foreground">{m.especialidad ?? 'Sin especialidad'}{m.subespecialidad ? ` · ${m.subespecialidad}` : ''}</small>
          {lic && <span className="text-xs font-semibold text-muted-foreground">{lic}</span>}
        </button>
        <BotonIcono icono="ellipsis-vertical" etiqueta="Más opciones" onClick={(e) => menuMedico(e.currentTarget, m, perm, { abrir, editar, cambio })} />
      </div>
      <dl className="m-0 grid grid-cols-3 gap-2 rounded-lg bg-muted/60 p-3 text-center">
        {([['citas hoy', m.citasHoy], ['consultas 30 d', m.consultas30], ['pacientes', m.pacientes]] as const).map(([l, v]) => (
          <div key={l} className="flex min-w-0 flex-col"><dd className="m-0 text-lg font-bold tabular-nums">{nf(v)}</dd><dt className="order-2 truncate text-xs text-muted-foreground">{l}</dt></div>))}
      </dl>
      <div className="flex flex-wrap gap-2">
        <Insignia tono={m.firma ? 'ok' : 'aviso'} icono="signature">{m.firma ? 'Firma' : 'Sin firma'}</Insignia>
        <Insignia tono={m.sello ? 'ok' : 'aviso'} icono="stamp">{m.sello ? 'Sello' : 'Sin sello'}</Insignia>
        <Insignia tono={m.usuario ? 'ok' : 'aviso'} icono={m.usuario ? 'user-round-check' : 'user-round-x'}>{m.esMio ? 'Tú' : m.usuario ? 'Con usuario' : 'Sin usuario'}</Insignia>
        {!m.activo && <Insignia tono="neutro">Inactivo</Insignia>}
      </div>
      <Boton variante="soft" tamano="sm" icono={m.esMio ? 'sun' : 'stethoscope'} className="mt-auto self-start" onClick={abrir}>{m.esMio ? 'Mi consultorio' : 'Ver consultorio'}</Boton>
    </Caja>
  );
}
