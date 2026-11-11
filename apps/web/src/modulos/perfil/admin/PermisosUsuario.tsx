import { useEffect, useState } from 'react';
import type { PermisosResumen } from '@ecovita/shared';
import { Icono, Vacio } from '@/kit';
import { leerPermisos } from './api';

/**
 * Pestaña Permisos (solo en el perfil de otra persona): qué puede hacer, por sección del catálogo. Se editan en el
 * módulo Usuarios (usuarios.php › Permisos); aquí solo se consultan.
 */
export function PermisosUsuario({ id, version }: { id: number; version: number }) {
  const [p, setP] = useState<PermisosResumen | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    const ctrl = new AbortController();
    leerPermisos(id, ctrl.signal).then(setP).catch(() => !ctrl.signal.aborted && setError(true));
    return () => ctrl.abort();
  }, [id, version]);
  if (error) return <Vacio icono="shield-alert" titulo="No se pudieron cargar sus permisos" error />;
  if (!p) return <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>;
  const pct = p.total ? Math.round((p.activos / p.total) * 100) : 0;
  return (
    <div className="eco-pf-pila">
      <p className={`eco-pf-aviso ${p.rol === 'superadmin' ? 'is-ok' : ''}`}>
        <Icono n="shield-check" />
        <span>
          {p.rol === 'superadmin'
            ? 'El superadministrador tiene todos los permisos.'
            : `Tiene ${p.activos} de ${p.total} permisos (${pct} %). Se editan en el módulo Usuarios, que llega en la siguiente ronda.`}
        </span>
      </p>
      <div className="eco-pf-permisos">
        {p.secciones.map((s) => (
          <section key={s.clave} className={`ck-card eco-pf-perm${s.activos.length ? '' : ' is-vacia'}`} style={{ ['--k' as string]: s.color }}>
            <header>
              <b>{s.nombre}</b>
              <span className={`ck-fact ${s.activos.length === s.total ? 'ck-fact--ok' : ''}`}>{s.activos.length}/{s.total}</span>
            </header>
            <small className="ck-hint">{s.grupo}</small>
            {s.activos.length ? (
              <ul>{s.activos.map((a) => <li key={a}><Icono n="check" /> {a}</li>)}</ul>
            ) : (
              <p className="ck-hint">Sin acceso.</p>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
