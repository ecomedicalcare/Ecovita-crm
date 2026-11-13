import type { DetallePapelera as Detalle } from '@ecovita/shared';
import { Boton, Modal, Vacio, fechaHora } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';
import { rolInfo } from './formato';

/** «Datos del usuario eliminado» (modalDetalle de papelera-usuarios.php): datos, eliminación y los permisos que tenía. */
interface Props {
  id: number | null;
  onCerrar: () => void;
  onRestaurar: (id: number, nombre: string) => void;
}

export function DetallePapelera({ id, onCerrar, onRestaurar }: Props) {
  const { datos: d, error } = useConsulta<Detalle>(`/api/usuarios/papelera/${id ?? 0}`, () => api.detallePapelera(id ?? 0), { activa: id !== null });
  const u = d?.usuario;
  const fila = (k: string, v: string) => (
    <div key={k}><dt>{k}</dt><dd>{v}</dd></div>
  );
  return (
    <Modal
      abierto={id !== null}
      onCerrar={onCerrar}
      titulo="Datos del usuario eliminado"
      icono="file-user"
      tamano="lg"
      acento="#64748b"
      pie={
        <>
          <Boton onClick={onCerrar}>Cerrar</Boton>
          {u && <Boton variante="primary" icono="rotate-ccw" onClick={() => onRestaurar(u.id, u.nombre || u.username)}>Restaurar</Boton>}
        </>
      }
    >
      {error && !d ? <Vacio icono="circle-x" titulo="No se pudo cargar" detalle={error} error />
        : !u ? <div className="eco-esqueleto" aria-busy="true"><i /><i /></div>
          : (
            <div className="eco-gu-det">
              <section>
                <h4>Datos personales</h4>
                <dl className="eco-pf-dl">
                  {[fila('Nombre', u.nombre || '—'), fila('Usuario', `@${u.username}`), fila('Correo', u.email), fila('Teléfono', u.telefono || '—'),
                    fila('Rol', rolInfo(u.rol)[0]), fila('Creado', fechaHora(u.creado)), fila('Último acceso', u.ultimoAcceso ? fechaHora(u.ultimoAcceso) : 'Nunca')]}
                </dl>
              </section>
              <section>
                <h4>Eliminación</h4>
                <dl className="eco-pf-dl">
                  {[fila('Eliminado por', u.eliminadoPor ?? 'Sistema'), fila('Fecha', fechaHora(u.eliminado)), fila('Motivo', u.motivo || '—'),
                    fila('Se borra para siempre', `${fechaHora(u.expira)} (en ${u.dias} días)`)]}
                </dl>
              </section>
              <section className="eco-gu-det__perm">
                <h4>Permisos que tenía ({d.permisos.length})</h4>
                {d.permisos.length ? <ul>{d.permisos.map((p) => <li key={p}>{p}</li>)}</ul> : <p className="ck-hint">{u.rol === 'superadmin' ? 'Superadministrador: todos.' : 'Ninguno guardado.'}</p>}
              </section>
            </div>
          )}
    </Modal>
  );
}
