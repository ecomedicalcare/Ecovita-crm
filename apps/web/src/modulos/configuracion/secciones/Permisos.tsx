import { ROLES_INFO } from '@ecovita/shared';
import { BotonEnlace, Cargando, Icono, Tarjeta as Caja, Vacio, nf } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import * as uapi from '../../usuarios/api';
import { AREAS, TOTAL } from '../../usuarios/permisos/catalogo';
import { Tarjeta } from '../empresa/piezas';
import { ANILLO, ANILLO_CENTRO, AYUDA, ICONO_TONO, RES_INFO } from '../clases';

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
  if (!d) return <Cargando n={3} />;
  const tarjeta = (rol: string, todos: boolean) => {
    const [n, ic, c, desc] = ROLES_INFO[rol] ?? [rol, 'user', '#64748b', ''], v = d.plantillas[rol] ?? {};
    const mods = MODS.map((m) => ({ ...m, on: todos ? m.p.length : m.p.filter((p) => v[p.k]).length })).filter((m) => m.on > 0);
    const on = todos ? TOTAL : mods.reduce((t, m) => t + m.on, 0), pct = Math.round((on / Math.max(1, TOTAL)) * 100);
    return (
      <Caja key={rol} libre clase="flex min-w-0 flex-col gap-3 p-4" style={{ ['--k' as string]: c }}>
        <header className="flex min-w-0 items-center gap-3"><span className={ICONO_TONO}><Icono n={ic} /></span>
          <div className="min-w-0 flex-1"><h3 className="m-0 text-base font-bold">{n}</h3><p className="m-0 text-xs text-muted-foreground">{desc}</p></div>
          <span className={ANILLO} style={{ ['--p' as string]: pct }} role="img" aria-label={`${on} de ${TOTAL} permisos`}><i className={`${ANILLO_CENTRO} text-xs`}>{on}/{TOTAL}</i></span></header>
        <small className="inline-flex items-center gap-1.5 text-xs text-muted-foreground [&_svg]:size-3.5"><Icono n="users-round" /> {nf(por[rol] ?? 0)} cuenta{por[rol] === 1 ? '' : 's'} con este rol</small>
        {mods.length ? <ul className="m-0 grid max-h-60 list-none grid-cols-1 gap-1.5 overflow-auto p-0 sm:grid-cols-2">{mods.map((m) => (
          <li key={m.m} className="flex min-w-0 items-center gap-2 rounded-lg bg-k/10 px-2 py-1.5 text-xs [&_svg]:size-3.5 [&_svg]:flex-none [&_svg]:text-k" style={{ ['--k' as string]: m.c }}>
            <Icono n={m.ico} /><span className="min-w-0 flex-1 truncate">{m.l}</span><b className="tabular-nums text-muted-foreground">{m.on}/{m.p.length}</b></li>))}</ul>
          : <p className={AYUDA}>Sin permisos: solo podrá entrar a su perfil.</p>}
      </Caja>);
  };
  return <div className="flex min-w-0 flex-col gap-4">
    <p className={`${RES_INFO} text-sm`}><Icono n="info" /><span>El <b>superadministrador</b> siempre tiene todos los permisos y es el único que gestiona usuarios. Cada cuenta nueva recibe la plantilla de su rol; después puedes ajustar a cada persona desde Usuarios.</span></p>
    <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-2">{tarjeta('superadmin', true)}{ROLES.map((r) => tarjeta(r, false))}</div>
    <Tarjeta icono="sliders-horizontal" tinte="indigo" titulo="Editar permisos" desc="Las plantillas por rol y los permisos de cada persona se editan en Usuarios">
      <div className="flex flex-wrap justify-end gap-2"><BotonEnlace href="/usuarios" icono="users-round">Ir a Usuarios</BotonEnlace>
        <BotonEnlace href="/usuarios?tab=plantillas" variante="primary" icono="sliders-horizontal">Editar permisos por defecto</BotonEnlace></div>
    </Tarjeta>
  </div>;
}
