import type { DatosPerfil } from '@ecovita/shared';
import { Insignia } from '@/components/ecognia/Insignias';
import { BotonEnlace } from '@/kit';
import { AYUDA, Caja } from './piezas';

/**
 * Conexión Mi perfil / Usuarios ↔ Médicos: el perfil de médico vinculado a la cuenta (medicos.admin_user_id) con su
 * especialidad, exequátur y si ya tiene firma y sello, y el acceso directo al consultorio. Si no tiene, el botón para
 * crearlo (el propio usuario: «Crear mi perfil»; el superadmin desde Usuarios: «Crear perfil de médico» con su cuenta).
 */
export function TarjetaMedico({ d, deOtro }: { d: DatosPerfil; deOtro?: boolean }) {
  const m = d.medico;
  return (
    <Caja icono="stethoscope" titulo={deOtro ? 'Perfil de médico' : 'Mi perfil de médico'} extra={m ? (
        <BotonEnlace variante="soft" tamano="sm" icono={deOtro ? 'arrow-right' : 'sun'} href={`/medicos/${m.id}`}>{deOtro ? 'Ver consultorio' : 'Mi consultorio'}</BotonEnlace>
      ) : (
        <BotonEnlace variante="soft" tamano="sm" icono="user-round-plus" href={deOtro ? `/medicos?nuevo=1&usuario=${d.usuario.id}` : '/medicos?mi_perfil=1'}>{deOtro ? 'Crear perfil de médico' : 'Crear mi perfil'}</BotonEnlace>
      )}>
      {m ? (
        <div className="grid gap-2">
          <b>{m.nombre}</b>
          <span className="text-sm text-muted-foreground">{[m.especialidad ?? 'Sin especialidad', m.exequatur && `Exequátur ${m.exequatur}`, m.consultorio].filter(Boolean).join(' · ')}</span>
          <div className="mt-1 flex flex-wrap gap-2">
            <Insignia tono={m.activo ? 'ok' : 'peligro'}>{m.activo ? 'Activo' : 'Inactivo'}</Insignia>
            <Insignia tono={m.firma ? 'ok' : 'aviso'} icono="signature">{m.firma ? 'Firma registrada' : 'Sin firma'}</Insignia>
            <Insignia tono={m.sello ? 'ok' : 'aviso'} icono="stamp">{m.sello ? 'Sello registrado' : 'Sin sello'}</Insignia>
          </div>
        </div>
      ) : (
        <p className={AYUDA}>{deOtro ? 'Esta cuenta no tiene perfil de médico. Si atiende pacientes, créalo para que vea su consultorio y firme con su usuario.'
          : 'Si atiendes pacientes, crea tu perfil para ver tus citas del día, tus pacientes con su evolución y registrar tu firma y sello.'}</p>
      )}
    </Caja>
  );
}
