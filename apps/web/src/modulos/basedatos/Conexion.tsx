import { Tarjeta } from '@/kit';
import { Aviso, Pares } from '@/components/ecognia/Bloques';
import { Titulo } from './Titulo';
import type { EstadoBase } from './tipos';

/** Tarjeta con el estado de la conexión a PostgreSQL (la usan Base de datos y la copia final de pacientes). */
export function Conexion({ d }: { d: EstadoBase }) {
  const c = d.conexion;
  return (
    <Tarjeta aria-label="Conexión">
      <Titulo icono="plug" titulo="Conexión" />
      {!d.configurado
        ? <Aviso tono="aviso">Falta configurar PostgreSQL en el servidor: PGHOST, PGPORT, PGDATABASE, PGUSER y PGPASSWORD en .env.production.</Aviso>
        : !c.ok ? <Aviso tono="peligro" titulo="No se pudo conectar">{c.error}</Aviso>
          : <Pares items={[{ clave: 'Base', valor: c.base }, { clave: 'Usuario', valor: c.usuario }, { clave: 'Versión', valor: c.version }, { clave: 'Zona del servidor', valor: c.zona }]} />}
    </Tarjeta>
  );
}
