import { Link, useNavigate } from 'react-router-dom';
import { colorEmp, coberturaEmp, inicialesEmp, type EmpresaFila, type PermEmp } from '@ecovita/shared';
import { BotonIcono, Icono, fecha } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { Checkbox } from '@/components/ui/checkbox';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';
import { srcLogo } from './logo';
import { pedirEnvio } from '../evaluaciones/envios/estado';
import { alternar, menuEmpresa } from './acciones';
import { AVISO, CIFRA, CIFRAS, LINEA, LOGO, PIE, TARJETA, TARJETA_SEL } from './clases';

/** Tarjeta de empresa: logo o iniciales, sector, RNC, vinculados, evaluaciones, cobertura, contacto y acciones. */
export function Tarjeta({ e, perm, sel, alSel, editar }: { e: EmpresaFila; perm: PermEmp; sel: boolean; alSel: (v: boolean) => void; editar: () => void }) {
  const nav = useNavigate();
  const cob = coberturaEmp(e.vinculados, e.cantidad_empleados);
  const ver = `/empresas/${e.id}`;
  const apagada = e.activo ? '' : 'opacity-55 grayscale';
  return (
    <article className={cn(TARJETA, sel && TARJETA_SEL)}>
      <div className="flex items-start gap-4">
        <Link className={cn(LOGO, apagada, e.logo && 'bg-white')} style={e.logo ? undefined : { background: colorEmp(e.id) }} to={ver} aria-label={`Ver ${e.nombre}`}>
          {e.logo ? <img src={srcLogo(e.logo)!} alt="" className="size-full object-contain" /> : <span>{inicialesEmp(e.nombre)}</span>}
        </Link>
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <Link className={cn('text-base leading-tight font-extrabold wrap-anywhere text-foreground no-underline hover:text-marca', apagada)} to={ver}>{e.nombre}</Link>
          <div className="flex flex-wrap items-center gap-2">
            {e.sector && <Insignia icono="tag">{e.sector}</Insignia>}
            {e.rnc && <span className="font-mono text-xs text-muted-foreground">RNC {e.rnc}</span>}
            {!e.activo && <Insignia tono="aviso">Inactiva</Insignia>}
          </div>
        </div>
        {perm.eliminar && <label className="-m-2 grid flex-none cursor-pointer place-items-center p-2 pointer-coarse:size-12">
          <Checkbox checked={sel} onCheckedChange={(v) => alSel(v === true)} aria-label={`Seleccionar ${e.nombre}`} /></label>}
      </div>
      <div className={cn(CIFRAS, apagada)}>
        <div className={CIFRA}><b>{e.vinculados}</b><span>Vinculados</span></div>
        <div className={CIFRA}><b>{e.evaluaciones}</b><span>Evaluaciones</span></div>
        <div className={CIFRA} title={cob === null ? 'Indica la cantidad de empleados para ver la cobertura' : `${e.vinculados} de ${e.cantidad_empleados} empleados vinculados`}>
          <AnilloMini pct={cob} /><span>Cobertura</span>
        </div>
      </div>
      <div className="flex min-w-0 flex-col gap-1 text-xs">
        {e.contacto_nombre && <span className={LINEA}><Icono n="user-round" /> {e.contacto_nombre}{e.contacto_cargo && ` · ${e.contacto_cargo}`}</span>}
        {e.email ? <span className={LINEA}><Icono n="mail" /> {e.email}</span> : <span className={cn(LINEA, AVISO)}><Icono n="mail-x" /> Sin correo</span>}
        {e.ultima_eval && <span className={cn(LINEA, 'text-muted-foreground')}><Icono n="calendar-check" /> Última evaluación: {fecha(e.ultima_eval)}</span>}
      </div>
      <div className={PIE}>
        {perm.editar ? <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-muted-foreground pointer-coarse:min-h-12" title={e.activo ? 'Activa — toca para desactivar' : 'Inactiva — toca para activar'}>
          <Switch checked={e.activo} onCheckedChange={() => void alternar(e)} aria-label={e.activo ? 'Desactivar empresa' : 'Activar empresa'} />
          <span className={e.activo ? 'text-ok-texto' : undefined}>{e.activo ? 'Activa' : 'Inactiva'}</span></label> : <span />}
        <div className="flex items-center gap-1">
          <BotonIcono icono="eye" etiqueta="Ver ficha" onClick={() => nav(ver)} />
          {perm.editar && <BotonIcono icono="pencil" etiqueta="Editar" onClick={editar} />}
          {perm.correo && <BotonIcono icono="mail" etiqueta="Enviar evaluaciones por correo"
            onClick={() => pedirEnvio({ tipo: 'empresas', origen: { todo: true, f: { empresa: String(e.id) } } })} />}
          <BotonIcono icono="ellipsis-vertical" etiqueta="Más acciones" onClick={(x) => menuEmpresa(x.currentTarget, e, perm, { editar, ir: nav })} />
        </div>
      </div>
    </article>
  );
}

/** Cobertura de la plantilla en un anillo pequeño (SVG). */
function AnilloMini({ pct }: { pct: number | null }) {
  const r = 17, largo = 2 * Math.PI * r, v = Math.max(0, Math.min(100, pct ?? 0));
  return (
    <span className="relative grid size-10 place-items-center">
      <svg viewBox="0 0 40 40" className="absolute inset-0 size-full -rotate-90" aria-hidden="true">
        <circle cx="20" cy="20" r={r} fill="none" strokeWidth="4" className="stroke-muted" />
        <circle cx="20" cy="20" r={r} fill="none" strokeWidth="4" strokeLinecap="round" className="stroke-marca" strokeDasharray={`${(v / 100) * largo} ${largo}`} />
      </svg>
      <b className="relative text-2xs text-marca tabular-nums">{pct === null ? '—' : `${pct}%`}</b>
    </span>
  );
}
