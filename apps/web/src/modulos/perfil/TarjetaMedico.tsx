import { Link } from 'react-router-dom';
import type { DatosPerfil } from '@ecovita/shared';
import { Icono } from '@/kit';

/**
 * Conexión Mi perfil / Usuarios ↔ Médicos: el perfil de médico vinculado a la cuenta (medicos.admin_user_id) con su
 * especialidad, exequátur y si ya tiene firma y sello, y el acceso directo al consultorio. Si no tiene, el botón para
 * crearlo (el propio usuario: «Crear mi perfil»; el superadmin desde Usuarios: «Crear perfil de médico» con su cuenta).
 */
export function TarjetaMedico({ d, deOtro }: { d: DatosPerfil; deOtro?: boolean }) {
  const m = d.medico;
  return (
    <section className="ck-card eco-pf-caja [&_h3]:flex [&_h3]:items-center [&_h3]:gap-2">
      <div className="eco-pf-caja__head">
        <h3><Icono n="stethoscope" /> {deOtro ? 'Perfil de médico' : 'Mi perfil de médico'}</h3>
        {m ? (
          <Link className="ck-btn ck-btn--soft ck-btn--sm" to={`/medicos/${m.id}`}><Icono n={deOtro ? 'arrow-right' : 'sun'} /> {deOtro ? 'Ver consultorio' : 'Mi consultorio'}</Link>
        ) : (
          <Link className="ck-btn ck-btn--soft ck-btn--sm" to={deOtro ? `/medicos?nuevo=1&usuario=${d.usuario.id}` : '/medicos?mi_perfil=1'}>
            <Icono n="user-round-plus" /> {deOtro ? 'Crear perfil de médico' : 'Crear mi perfil'}</Link>
        )}
      </div>
      {m ? (
        <div className="grid gap-1.5">
          <b>{m.nombre}</b>
          <span className="ck-muted">{[m.especialidad ?? 'Sin especialidad', m.exequatur && `Exequátur ${m.exequatur}`, m.consultorio].filter(Boolean).join(' · ')}</span>
          <div className="mt-1 flex flex-wrap gap-1.5">
            <span className={`ck-tag ck-tag--${m.activo ? 'ok' : 'danger'}`}>{m.activo ? 'Activo' : 'Inactivo'}</span>
            <span className={`ck-tag ck-tag--${m.firma ? 'ok' : 'warn'}`}><Icono n="signature" /> {m.firma ? 'Firma registrada' : 'Sin firma'}</span>
            <span className={`ck-tag ck-tag--${m.sello ? 'ok' : 'warn'}`}><Icono n="stamp" /> {m.sello ? 'Sello registrado' : 'Sin sello'}</span>
          </div>
        </div>
      ) : (
        <p className="ck-hint">{deOtro ? 'Esta cuenta no tiene perfil de médico. Si atiende pacientes, créalo para que vea su consultorio y firme con su usuario.'
          : 'Si atiendes pacientes, crea tu perfil para ver tus citas del día, tus pacientes con su evolución y registrar tu firma y sello.'}</p>
      )}
    </section>
  );
}
