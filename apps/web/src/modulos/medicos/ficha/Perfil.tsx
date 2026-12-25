import { Link } from 'react-router-dom';
import type { Medico, OpcionesMedicos } from '@ecovita/shared';
import { Boton, fecha } from '@/kit';
import { Pares } from '@/components/ecognia/Bloques';
import { REJILLA_CAJAS } from '../clases';
import { Cabeza, Caja, Vacia } from '../piezas';
import { ArsMedico } from './ArsMedico';
import { HonorariosMedico } from './Honorarios';

/** Datos del perfil (personales, profesionales, contacto, cuenta del CRM y notas). */
export const kv = (clave: string, v: React.ReactNode) => ({ clave, valor: v || <span className="text-muted-foreground">Sin dato</span> });

export function Perfil({ m, op, editar }: { m: Medico; op: OpcionesMedicos; editar: () => void }) {
  return (
    <div className="flex flex-col gap-6">
      <Cabeza ico="id-card" titulo="Perfil" sub={m.esMio ? 'Tus datos profesionales. Puedes editarlos cuando quieras.' : undefined}
        extra={m.puedeEditar && <Boton tamano="sm" variante="primary" icono="pencil" onClick={editar}>Editar</Boton>} />
      <div className={REJILLA_CAJAS}>
        <Caja ico="user-round" titulo="Datos personales">
          <Pares items={[kv('Nombre', `${m.nombre} ${m.apellido}`), kv('Cédula', m.cedula), kv('Sexo', m.sexo === 'F' ? 'Femenino' : 'Masculino'), kv('Nacimiento', m.fechaNacimiento ? fecha(m.fechaNacimiento) : null)]} />
        </Caja>
        <Caja ico="award" titulo="Datos profesionales">
          <Pares items={[kv('Especialidad', m.especialidad), kv('Subespecialidad', m.subespecialidad), kv('Exequátur', m.exequatur), kv('CMD', m.cmd), kv('Consultorio', m.consultorio)]} />
        </Caja>
        <Caja ico="phone" titulo="Contacto">
          <Pares items={[kv('Correo', m.email), kv('Teléfono', m.telefono), kv('Teléfono alterno', m.telefonoAlt), kv('Dirección', m.direccion)]} />
        </Caja>
        <Caja ico="user-round-check" titulo="Cuenta de acceso">
          {m.usuarioId ? (
            <Pares items={[kv('Usuario', op.perm.admin ? <Link className="text-foreground underline" to={`/perfil/${m.usuarioId}`}>{m.usuario}</Link> : m.usuario),
              kv('Correo de la cuenta', m.usuarioEmail), kv('Rol', m.usuarioRol)]} />
          ) : (
            <Vacia ico="user-round-x" txt={`Sin usuario vinculado: no puede ver su consultorio ni firmar con su cuenta.${op.perm.admin ? ' Edita el perfil para vincularlo.' : ''}`} />
          )}
        </Caja>
        <HonorariosMedico id={m.id} />
        <ArsMedico id={m.id} nombre={`${m.nombre} ${m.apellido}`.trim()} />
        {m.notas && <Caja ico="sticky-note" titulo="Notas internas"><p className="m-0 text-sm whitespace-pre-wrap">{m.notas}</p></Caja>}
      </div>
    </div>
  );
}
