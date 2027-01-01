import { useState } from 'react';
import { Boton, CabeceraPagina, Cargando, Icono, Pagina, Tarjeta, Vacio, plural, toast, Reintentar } from '@/kit';
import { api } from '@/lib/api';
import { useConsulta } from '@/lib/consulta';
import { cn } from '@/lib/utils';
import { Conexion } from './Conexion';
import { Servidor } from './Servidor';
import { Respaldos } from './Respaldos';
import { Titulo } from './Titulo';
import type { EstadoBase } from './tipos';

/**
 * Base de datos (solo superadmin): conexión a PostgreSQL, respaldos (res-1) y migraciones del esquema de sql/pg/. Las pendientes también se
 * aplican solas al arrancar la API; este botón sirve para revisarlas o aplicarlas sin reiniciar. Vivía en /migracion y
 * se separó en lim-1 (Carlos, 10-dic-2026) para poder borrar la copia del sistema anterior.
 */
const CLAVE = '/api/basedatos';

export function PaginaBaseDatos() {
  const { datos: d, error, recargar } = useConsulta(CLAVE, () => api<EstadoBase>(CLAVE));
  const [ocupado, setOcupado] = useState(false);
  const pendientes = d?.esquema.filter((m) => !m.aplicada).length ?? 0;

  const aplicar = async () => {
    setOcupado(true);
    try {
      const r = await api<{ aplicadas: string[]; avisos: string[] }>('/api/basedatos/esquema', { method: 'POST' });
      toast('ok', r.aplicadas.length ? `Aplicadas: ${r.aplicadas.join(', ')}` : 'El esquema ya estaba al día.');
      r.avisos.forEach((a) => toast('warn', a));
    } catch (e) {
      toast('error', (e as Error).message);
    } finally {
      setOcupado(false);
      await recargar();
    }
  };

  if (error && !d) return <Pagina><Vacio error icono="database" titulo={error} extra={<Reintentar fn={recargar} />} /></Pagina>;
  if (!d) return <Pagina><Cargando /></Pagina>;
  return (
    <Pagina>
      <CabeceraPagina icono="database" titulo="Base de datos" sub="Conexión a PostgreSQL, servidor, respaldos y migraciones del esquema." />
      <Conexion d={d} />
      <Servidor s={d.servidor} />
      {d.conexion.ok && <Respaldos />}
      {d.conexion.ok && (
        <Tarjeta aria-label="Esquema">
          <Titulo icono="layers" titulo="Esquema" sub="Las migraciones pendientes se aplican solas al arrancar el servidor."
            extra={<Boton icono="play" ocupado={ocupado} disabled={ocupado} onClick={() => void aplicar()}>
              {pendientes ? `Aplicar ${plural(pendientes, 'pendiente')}` : 'Revisar'}</Boton>} />
          <ul className="m-0 grid list-none gap-2 p-0 max-sm:gap-4 text-sm">
            {d.esquema.map((m) => (
              <li key={m.version} className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0">
                <Icono n={m.cambiada ? 'triangle-alert' : m.aplicada ? 'circle-check' : 'circle-dashed'} className={cn('size-4 flex-none', m.cambiada ? 'text-aviso' : m.aplicada ? 'text-ok' : 'text-muted-foreground')} />
                <b className="break-all">{m.nombre}</b>
                <span className="text-muted-foreground">{m.cambiada ? 'Cambió después de aplicarse' : m.aplicada ? `Aplicada ${m.aplicada}` : 'Pendiente'}</span>
              </li>
            ))}
          </ul>
        </Tarjeta>
      )}
    </Pagina>
  );
}
