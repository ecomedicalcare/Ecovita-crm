import { useNavigate } from 'react-router-dom';
import type { FilaMedico, PermisosMedicos } from '@ecovita/shared';
import { BotonIcono, Icono, nf } from '@/kit';
import { menuMedico } from './acciones';
import { Avatar } from './piezas';
import '@/kit/estilos/modulos/medicos.css';

/** Tarjeta del directorio (md-card): foto, especialidad, licencias, números y estado de firma, sello y usuario. */
export function Tarjeta({ m, i, perm, editar, cambio }: { m: FilaMedico; i: number; perm: PermisosMedicos; editar: () => void; cambio: () => void }) {
  const ir = useNavigate();
  const abrir = () => ir(`/medicos/${m.id}`);
  return (
    <article className={`md-card ck-card${m.activo ? '' : ' is-off'}${m.esMio ? ' is-mio' : ''}`} style={{ ['--i' as string]: i }}>
      <div className="md-card__top">
        <Avatar foto={m.foto} nombre={m.nombreCompleto} sexo={m.sexo} />
        <button type="button" className="md-card__id" onClick={abrir}>
          <b>{m.nombreCompleto}</b>
          <small>{m.especialidad ?? 'Sin especialidad'}{m.subespecialidad ? ` · ${m.subespecialidad}` : ''}</small>
          {(m.exequatur || m.cmd) && <span className="md-card__lic">{[m.exequatur && `Exeq. ${m.exequatur}`, m.cmd && `CMD ${m.cmd}`].filter(Boolean).join(' · ')}</span>}
        </button>
        <BotonIcono icono="ellipsis-vertical" etiqueta="Más opciones" onClick={(e) => menuMedico(e.currentTarget, m, perm, { abrir, editar, cambio })} />
      </div>
      <div className="md-card__stats">
        <div><b>{nf(m.citasHoy)}</b><small>citas hoy</small></div>
        <div><b>{nf(m.consultas30)}</b><small>consultas 30 d</small></div>
        <div><b>{nf(m.pacientes)}</b><small>pacientes</small></div>
      </div>
      <div className="md-card__tags">
        <span className={`md-doc ${m.firma ? 'is-ok' : 'is-no'}`}><Icono n="signature" /> {m.firma ? 'Firma' : 'Sin firma'}</span>
        <span className={`md-doc ${m.sello ? 'is-ok' : 'is-no'}`}><Icono n="stamp" /> {m.sello ? 'Sello' : 'Sin sello'}</span>
        <span className={`md-doc ${m.usuario ? 'is-ok' : 'is-no'}`} title={m.usuario ?? 'Sin usuario de acceso'}>
          <Icono n={m.usuario ? 'user-round-check' : 'user-round-x'} /> {m.esMio ? 'Tú' : m.usuario ? 'Con usuario' : 'Sin usuario'}</span>
        {!m.activo && <span className="md-doc is-no">Inactivo</span>}
      </div>
      <button type="button" className="ck-btn ck-btn--soft ck-btn--sm md-card__go" onClick={abrir}>
        <Icono n={m.esMio ? 'sun' : 'arrow-right'} /> {m.esMio ? 'Mi consultorio' : 'Ver consultorio'}
      </button>
    </article>
  );
}
