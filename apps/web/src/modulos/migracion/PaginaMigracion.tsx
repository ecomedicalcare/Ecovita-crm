import { useState } from 'react';
import { Boton, Icono, Vacio, confirmar, nf, toast } from '@/kit';
import { api } from '@/lib/api';
import { useConsulta } from '@/lib/consulta';
import { Seccion } from '../pacientes/Seccion';
import { Area } from './Area';
import { ArchivosCrm } from './ArchivosCrm';
import type { EstadoMigracion, ResultadoMapa } from './tipos';
import '@/kit/estilos/modulos/migracion.css';

/**
 * Migración a PostgreSQL (docs/postgres/plan.md, solo superadmin): estado de la conexión, migraciones del esquema y la
 * copia por áreas desde el MySQL del CRM, que solo se lee. Repetible: volver a copiar actualiza, no duplica.
 */
const CLAVE = '/api/migracion';

export function PaginaMigracion() {
  const { datos: d, error, recargar } = useConsulta(CLAVE, () => api<EstadoMigracion>(CLAVE));
  const [ocupado, setOcupado] = useState<string | null>(null);
  const pendientes = d?.esquema.filter((m) => !m.aplicada).length ?? 0;

  const aplicar = async () => {
    setOcupado('esquema');
    try {
      const r = await api<{ aplicadas: string[]; avisos: string[] }>('/api/migracion/esquema', { method: 'POST' });
      toast('ok', r.aplicadas.length ? `Aplicadas: ${r.aplicadas.join(', ')}` : 'El esquema ya estaba al día.');
      r.avisos.forEach((a) => toast('warn', a));
    } catch (e) {
      toast('error', (e as Error).message);
    } finally {
      setOcupado(null);
      await recargar();
    }
  };
  const copiar = async (area: string) => {
    setOcupado(area);
    try {
      const r = await api<{ ok: boolean; informe: ResultadoMapa[] }>('/api/migracion/copiar', { method: 'POST', body: JSON.stringify({ area }) });
      toast(r.ok ? 'ok' : 'warn', `${r.ok ? 'Copia completa' : 'Copia con errores'}: ${nf(r.informe.reduce((t, x) => t + x.escritos, 0))} filas.`);
    } catch (e) {
      toast('error', (e as Error).message);
    } finally {
      setOcupado(null);
      await recargar();
    }
  };
  const desdeCero = async () => {
    if (!d || !(await confirmar({ title: '¿Vaciar y copiar todo de nuevo?', text: 'Se borran los datos de PostgreSQL (el esquema y el MySQL del CRM no se tocan) y se copian otra vez desde cero, con los mismos id del CRM. Lo que se haya creado solo en Ecognia se pierde y, al terminar, hay que volver a iniciar sesión.', icon: 'warning', confirmButtonText: 'Vaciar y copiar' })).isConfirmed) return;
    setOcupado('vaciar');
    try {
      const r = await api<{ tablas: number }>('/api/migracion/vaciar', { method: 'POST' });
      toast('ok', `Se vaciaron ${nf(r.tablas)} tablas.`);
    } catch (e) {
      toast('error', (e as Error).message);
      setOcupado(null);
      return;
    }
    for (let pasada = 1; pasada <= 2; pasada++) for (const a of d.areas) await copiar(a.clave);
  };
  const copiarTodo = async () => {
    if (!d || !(await confirmar({ title: '¿Copiar todas las áreas?', text: 'Se lee el MySQL del CRM (sin cambiarlo) y se actualiza PostgreSQL área por área, en dos pasadas: la segunda resuelve las referencias entre áreas (una factura y su cita, una cita y su asiento).', icon: 'question', confirmButtonText: 'Copiar todo' })).isConfirmed) return;
    for (let pasada = 1; pasada <= 2; pasada++) for (const a of d.areas) await copiar(a.clave);
  };

  if (error && !d) return <Vacio error icono="database" titulo={error} />;
  if (!d) return <div className="ck-page"><div className="eco-esqueleto" aria-busy="true"><i /><i /></div></div>;
  return (
    <div className="ck-page mg-page">
      <header className="ck-header">
        <div>
          <h1 className="ck-title"><span className="ck-title__ico"><Icono n="database" /></span> Migración a PostgreSQL</h1>
          <p className="ck-sub">Copia la base del CRM a la base nueva de Ecognia. El MySQL solo se lee; se puede repetir cuantas veces haga falta.</p>
        </div>
        {d.conexion.ok && !pendientes && <div className="ck-actions"><Boton variante="ghost" icono="rotate-ccw" disabled={!!ocupado} onClick={() => void desdeCero()}>Vaciar y copiar</Boton><Boton variante="primary" icono="copy" ocupado={!!ocupado} onClick={() => void copiarTodo()}>Copiar todo</Boton></div>}
      </header>

      <Seccion ico="plug" titulo="Conexión">
        <div className="ck-card mg-con">
          {!d.configurado ? <p className="mg-aviso is-warn"><Icono n="triangle-alert" /> Falta configurar PostgreSQL en el servidor: PGHOST, PGPORT, PGDATABASE, PGUSER y PGPASSWORD en .env.production.</p>
            : !d.conexion.ok ? <p className="mg-aviso is-error"><Icono n="plug" /> No se pudo conectar: {d.conexion.error}</p>
              : <dl className="mg-dl"><div><dt>Base</dt><dd>{d.conexion.base}</dd></div><div><dt>Usuario</dt><dd>{d.conexion.usuario}</dd></div>
                <div><dt>Versión</dt><dd>{d.conexion.version}</dd></div><div><dt>Zona del servidor</dt><dd>{d.conexion.zona}</dd></div></dl>}
        </div>
      </Seccion>

      {d.conexion.ok && (
        <Seccion ico="layers" titulo="Esquema" extra={<Boton tamano="sm" variante={pendientes ? 'primary' : 'ghost'} icono="play" ocupado={ocupado === 'esquema'} disabled={!!ocupado} onClick={() => void aplicar()} className="ck-sec__end">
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

      {d.conexion.ok && !pendientes && d.areas.map((a) => <Area key={a.clave} a={a} ocupado={ocupado} copiar={() => void copiar(a.clave)} />)}
      {d.conexion.ok && !pendientes && <ArchivosCrm />}
    </div>
  );
}
