import { Icono } from '@/kit';
import { Seccion } from '../pacientes/Seccion';
import type { EstadoBase } from './tipos';
import '@/kit/estilos/modulos/migracion.css';

/** Tarjeta con el estado de la conexión a PostgreSQL (la usan Base de datos y la copia final de pacientes). */
export function Conexion({ d }: { d: EstadoBase }) {
  return (
    <Seccion ico="plug" titulo="Conexión">
      <div className="ck-card mg-con">
        {!d.configurado ? <p className="mg-aviso is-warn"><Icono n="triangle-alert" /> Falta configurar PostgreSQL en el servidor: PGHOST, PGPORT, PGDATABASE, PGUSER y PGPASSWORD en .env.production.</p>
          : !d.conexion.ok ? <p className="mg-aviso is-error"><Icono n="plug" /> No se pudo conectar: {d.conexion.error}</p>
            : <dl className="mg-dl"><div><dt>Base</dt><dd>{d.conexion.base}</dd></div><div><dt>Usuario</dt><dd>{d.conexion.usuario}</dd></div>
              <div><dt>Versión</dt><dd>{d.conexion.version}</dd></div><div><dt>Zona del servidor</dt><dd>{d.conexion.zona}</dd></div></dl>}
      </div>
    </Seccion>
  );
}
