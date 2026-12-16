import { Link } from 'react-router-dom';
import type { Medico, OpcionesMedicos } from '@ecovita/shared';
import { Boton, Icono, fecha } from '@/kit';
import { Cabeza, Caja } from '../piezas';
import { ArsMedico } from './ArsMedico';
import { HonorariosMedico } from './Honorarios';
import '@/kit/estilos/modulos/medicos.css';

/** Datos del perfil (personales, profesionales, contacto, cuenta del CRM y notas). */
export const Kv = ({ l, v, ancho }: { l: string; v: React.ReactNode; ancho?: boolean }) => <div className={`ck-kv${ancho ? ' ck-kv--wide' : ''}`}><span>{l}</span><b>{v || '—'}</b></div>;

export function Perfil({ m, op, editar }: { m: Medico; op: OpcionesMedicos; editar: () => void }) {
  return (
    <>
      <Cabeza ico="id-card" titulo="Perfil" sub={m.esMio ? 'Tus datos profesionales. Puedes editarlos cuando quieras.' : undefined}
        extra={m.puedeEditar && <Boton tamano="sm" variante="primary" icono="pencil" onClick={editar}>Editar</Boton>} />
      <div className="md-perfil">
        <Caja ico="user-round" titulo="Datos personales">
          <div className="ck-kvgrid"><Kv l="Nombre" v={`${m.nombre} ${m.apellido}`} /><Kv l="Cédula" v={m.cedula} /><Kv l="Sexo" v={m.sexo === 'F' ? 'Femenino' : 'Masculino'} /><Kv l="Nacimiento" v={m.fechaNacimiento ? fecha(m.fechaNacimiento) : null} /></div>
        </Caja>
        <Caja ico="award" titulo="Datos profesionales">
          <div className="ck-kvgrid"><Kv l="Especialidad" v={m.especialidad} /><Kv l="Subespecialidad" v={m.subespecialidad} /><Kv l="Exequátur" v={m.exequatur} /><Kv l="CMD" v={m.cmd} /><Kv l="Consultorio" v={m.consultorio} /></div>
        </Caja>
        <Caja ico="phone" titulo="Contacto">
          <div className="ck-kvgrid"><Kv l="Correo" v={m.email} /><Kv l="Teléfono" v={m.telefono} /><Kv l="Teléfono alterno" v={m.telefonoAlt} /><Kv l="Dirección" v={m.direccion} ancho /></div>
        </Caja>
        <Caja ico="user-round-check" titulo="Cuenta de acceso">
          {m.usuarioId ? (
            <div className="ck-kvgrid">
              <Kv l="Usuario" v={op.perm.admin ? <Link to={`/perfil/${m.usuarioId}`}>{m.usuario}</Link> : m.usuario} />
              <Kv l="Correo de la cuenta" v={m.usuarioEmail} /><Kv l="Rol" v={m.usuarioRol} />
            </div>
          ) : (
            <p className="md-box__vacio"><Icono n="user-round-x" /> Sin usuario vinculado: no puede ver su consultorio ni firmar con su cuenta.{op.perm.admin && ' Edita el perfil para vincularlo.'}</p>
          )}
        </Caja>
        <HonorariosMedico id={m.id} />
        <ArsMedico id={m.id} nombre={`${m.nombre} ${m.apellido}`.trim()} />
        {m.notas && <Caja ico="sticky-note" titulo="Notas internas"><p className="md-notas">{m.notas}</p></Caja>}
      </div>
    </>
  );
}
