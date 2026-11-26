import { Link, useNavigate } from 'react-router-dom';
import { colorEmp, coberturaEmp, inicialesEmp, type EmpresaFila, type PermEmp } from '@ecovita/shared';
import { BotonIcono, Icono, fecha } from '@/kit';
import { srcLogo } from './logo';
import { pedirEnvio } from '../evaluaciones/envios/estado';
import { alternar, menuEmpresa } from './acciones';
import '@/kit/estilos/modulos/empresas.css';

/** Tarjeta de empresa (emp-card del CRM): logo o iniciales, sector, RNC, vinculados, evaluaciones, cobertura, contacto y acciones. */
export function Tarjeta({ e, i, perm, sel, alSel, editar }: { e: EmpresaFila; i: number; perm: PermEmp; sel: boolean; alSel: (v: boolean) => void; editar: () => void }) {
  const nav = useNavigate();
  const cob = coberturaEmp(e.vinculados, e.cantidad_empleados);
  const ver = `/empresas/${e.id}`;
  return (
    <article className={`emp-card${e.activo ? '' : ' emp-card--inactivo'}`} style={{ ['--i' as string]: Math.min(i, 12), ['--k' as string]: colorEmp(e.id) }}>
      <div className="emp-card__top">
        <Link className="emp-card__logo" to={ver} aria-label={`Ver ${e.nombre}`}>
          {e.logo ? <img src={srcLogo(e.logo)!} alt="" className="emp-card__logo-img" /> : <span>{inicialesEmp(e.nombre)}</span>}
        </Link>
        <div className="emp-card__info">
          <Link className="emp-card__nombre" to={ver}>{e.nombre}</Link>
          <div className="emp-card__meta">
            {e.sector && <span className="ck-tag"><Icono n="tag" /> {e.sector}</span>}
            {e.rnc && <span className="emp-card__rnc">RNC {e.rnc}</span>}
            {!e.activo && <span className="ck-tag ck-tag--warn">Inactiva</span>}
          </div>
        </div>
        {perm.eliminar && <input type="checkbox" className="ck-chk" checked={sel} onChange={(x) => alSel(x.target.checked)} aria-label={`Seleccionar ${e.nombre}`} />}
      </div>
      <div className="emp-card__stats">
        <div className="emp-card__stat"><b>{e.vinculados}</b><span>Vinculados</span></div>
        <div className="emp-card__stat"><b>{e.evaluaciones}</b><span>Evaluaciones</span></div>
        <div className="emp-card__stat emp-card__cob" title={cob === null ? 'Indica la cantidad de empleados para ver la cobertura' : `${e.vinculados} de ${e.cantidad_empleados} empleados vinculados`}>
          <span className="ck-ring" style={{ ['--ck-p' as string]: cob ?? 0 }}><b>{cob === null ? '—' : `${cob}%`}</b></span><span>Cobertura</span>
        </div>
      </div>
      <div className="emp-card__contacto">
        {e.contacto_nombre && <span><Icono n="user-round" /> {e.contacto_nombre}{e.contacto_cargo && ` · ${e.contacto_cargo}`}</span>}
        {e.email ? <span><Icono n="mail" /> {e.email}</span> : <span className="emp-warn"><Icono n="mail-x" /> Sin correo</span>}
        {e.ultima_eval && <span className="emp-muted"><Icono n="calendar-check" /> Última evaluación: {fecha(e.ultima_eval)}</span>}
      </div>
      <div className="emp-card__actions">
        {perm.editar && <label className="ck-switch emp-sw" title={e.activo ? 'Activa — toca para desactivar' : 'Inactiva — toca para activar'}>
          <input type="checkbox" checked={e.activo} onChange={() => void alternar(e)} /><span className="ck-switch__track" /><span>{e.activo ? 'Activa' : 'Inactiva'}</span></label>}
        <div className="ck-acts">
          <BotonIcono icono="eye" etiqueta="Ver ficha" onClick={() => nav(ver)} />
          {perm.editar && <BotonIcono icono="pencil" etiqueta="Editar" onClick={editar} />}
          {perm.correo && <BotonIcono className="emp-btn-mail" icono="mail" etiqueta="Enviar evaluaciones por correo"
            onClick={() => pedirEnvio({ tipo: 'empresas', origen: { todo: true, f: { empresa: String(e.id) } } })} />}
          <BotonIcono icono="ellipsis-vertical" etiqueta="Más acciones" onClick={(x) => menuEmpresa(x.currentTarget, e, perm, { editar, ir: nav })} />
        </div>
      </div>
    </article>
  );
}
