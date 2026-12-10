import { useState } from 'react';
import { Boton, Icono, Vacio, toast } from '@/kit';
import { api } from '@/lib/api';
import { useConsulta } from '@/lib/consulta';
import { Seccion } from '../pacientes/Seccion';
import { Conexion } from './Conexion';
import type { EstadoBase } from './tipos';

/**
 * Base de datos (solo superadmin): conexión a PostgreSQL y migraciones del esquema de sql/pg/. Las pendientes también se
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

  if (error && !d) return <Vacio error icono="database" titulo={error} />;
  if (!d) return <div className="ck-page"><div className="eco-esqueleto" aria-busy="true"><i /><i /></div></div>;
  return (
    <div className="ck-page mg-page">
      <header className="ck-header">
        <div>
          <h1 className="ck-title"><span className="ck-title__ico"><Icono n="database" /></span> Base de datos</h1>
          <p className="ck-sub">Conexión a PostgreSQL y migraciones del esquema. Las pendientes se aplican solas al arrancar el servidor.</p>
        </div>
      </header>
      <Conexion d={d} />
      {d.conexion.ok && (
        <Seccion ico="layers" titulo="Esquema" extra={<Boton tamano="sm" variante={pendientes ? 'primary' : 'ghost'} icono="play" ocupado={ocupado} disabled={ocupado} onClick={() => void aplicar()} className="ck-sec__end">
          {pendientes ? `Aplicar ${pendientes} pendiente${pendientes === 1 ? '' : 's'}` : 'Revisar'}</Boton>}>
          <ul className="ck-card mg-esq">
            {d.esquema.map((m) => (
              <li key={m.version} className={m.aplicada ? 'is-ok' : 'is-pend'}>
                <Icono n={m.cambiada ? 'triangle-alert' : m.aplicada ? 'circle-check' : 'circle-dashed'} /> <b>{m.nombre}</b>
                <span>{m.cambiada ? 'Cambió después de aplicarse' : m.aplicada ? `Aplicada ${m.aplicada}` : 'Pendiente'}</span>
              </li>
            ))}
          </ul>
        </Seccion>
      )}
    </div>
  );
}
