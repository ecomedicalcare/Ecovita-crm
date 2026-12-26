import { Link } from 'react-router-dom';
import { ROLES_INFO } from '@ecovita/shared';
import { Icono, Vacio, nf } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import * as uapi from '../../usuarios/api';
import { AREAS, TOTAL } from '../../usuarios/permisos/catalogo';
import { Tarjeta } from '../empresa/piezas';
import './seguridad.css';
import { AYUDA } from '../clases';

/**
 * Seguridad y accesos › Permisos = pestaña «permisos» del CRM (RONDA 12, solo superadministrador): el resumen de la
 * plantilla de cada rol (cuántos permisos tiene y en qué módulos) y cuántas cuentas lo usan. Se editan en Usuarios ›
 * Permisos por defecto; cada persona se ajusta desde su ficha.
 */
const ROLES = ['admin', 'editor', 'visor'] as const;
const MODS = AREAS.flatMap((a) => a.mods);

export function Permisos() {
  const { datos: d, error } = useConsulta(uapi.CLAVE_PLANTILLAS, uapi.leerPlantillas);
  const { datos: l } = useConsulta(uapi.claveLista(uapi.FILTROS_INICIO), () => uapi.listar(uapi.FILTROS_INICIO));
  const por = l?.stats.porRol ?? {};
  if (error && !d) return <Vacio icono="triangle-alert" error titulo="No se pudo cargar" detalle={String(error)} />;
  if (!d) return <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>;
  const tarjeta = (rol: string, todos: boolean) => {
    const [n, ic, c, desc] = ROLES_INFO[rol] ?? [rol, 'user', '#64748b', ''], v = d.plantillas[rol] ?? {};
    const mods = MODS.map((m) => ({ ...m, on: todos ? m.p.length : m.p.filter((p) => v[p.k]).length })).filter((m) => m.on > 0);
    const on = todos ? TOTAL : mods.reduce((t, m) => t + m.on, 0), pct = Math.round((on / Math.max(1, TOTAL)) * 100);
    return (
      <article key={rol} className="ck-card cfg-perm-rol" style={{ ['--k' as string]: c }}>
        <header><span className="cfg-perm-rol__ico"><Icono n={ic} /></span><div><h3>{n}</h3><p>{desc}</p></div>
          <span className="cfg-perm-rol__pct" title={`${on} de ${TOTAL} permisos`}><svg viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="15.9" /><circle cx="18" cy="18" r="15.9" style={{ strokeDasharray: `${pct} 100` }} /></svg><b>{on}/{TOTAL}</b></span></header>
        <small className="cfg-perm-rol__n"><Icono n="users-round" /> {nf(por[rol] ?? 0)} cuenta{por[rol] === 1 ? '' : 's'} con este rol</small>
        {mods.length ? <ul className="cfg-perm-rol__mods">{mods.map((m) => <li key={m.m} style={{ ['--mc' as string]: m.c }}><Icono n={m.ico} /><span>{m.l}</span><b>{m.on}/{m.p.length}</b></li>)}</ul>
          : <p className={AYUDA}>Sin permisos: solo podrá entrar a su perfil.</p>}
      </article>);
  };
  return <>
    <p className="cfg-seg-alerta cfg-perm-info"><Icono n="info" /><span>El <b>superadministrador</b> siempre tiene todos los permisos y es el único que gestiona usuarios. Cada cuenta nueva recibe la plantilla de su rol; después puedes ajustar a cada persona desde Usuarios.</span></p>
    <div className="cfg-perm-roles">{tarjeta('superadmin', true)}{ROLES.map((r) => tarjeta(r, false))}</div>
    <Tarjeta icono="sliders-horizontal" tinte="indigo" titulo="Editar permisos" desc="Las plantillas por rol y los permisos de cada persona se editan en Usuarios">
      <div className="cfg-perm-acc"><Link className="ck-btn ck-btn--ghost" to="/usuarios"><Icono n="users-round" /> Ir a Usuarios</Link>
        <Link className="ck-btn ck-btn--primary" to="/usuarios?tab=plantillas"><Icono n="sliders-horizontal" /> Editar permisos por defecto</Link></div>
    </Tarjeta>
  </>;
}
