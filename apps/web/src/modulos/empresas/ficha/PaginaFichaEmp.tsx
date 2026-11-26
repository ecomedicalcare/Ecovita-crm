import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { colorEmp, coberturaEmp } from '@ecovita/shared';
import { Boton, BotonIcono, Icono, Vacio, fecha } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { EnviosEval } from '../../evaluaciones/envios/Envios';
import { pedirEnvio } from '../../evaluaciones/envios/estado';
import { menuEmpresa } from '../acciones';
import * as api from '../api';
import { FormEmpresa } from '../FormEmpresa';
import { LogoEditable } from './LogoEditable';
import { EmitidosRs } from '../../reporte-salud/Emitidos';
import { ModalEnviarRs } from '../../reporte-salud/ModalEnviarRs';
import '@/kit/estilos/modulos/empresas.css';

/**
 * Ficha de la empresa (empresas.php › modo ver): cabecera con indicadores (vinculados, evaluaciones, cobertura, última),
 * datos y contacto de RR. HH., empleados vinculados con buscador (con su cargo y área), últimas 30 evaluaciones y los
 * correos enviados a la empresa.
 */
const ESTADOS: Record<string, [string, string]> = { finalizado: ['Finalizada', 'ok'], borrador: ['Borrador', 'warn'], anulado: ['Anulada', 'danger'], solicitada: ['Solicitada', 'info'] };
const tel = (t: string) => <a href={`tel:${t.replace(/[^0-9+]/g, '')}`}>{t}</a>;
const vacio = <span className="emp-muted">—</span>;

export function PaginaFichaEmp() {
  const id = Number(useParams().id) || 0, nav = useNavigate();
  const { datos: d, error } = useConsulta(api.claveFicha(id), () => api.ficha(id), { frescoMs: 0 });
  const [buscar, setBuscar] = useState('');
  const [editar, setEditar] = useState(false);
  const [envioRs, setEnvioRs] = useState<{ id: number; codigo: string } | null>(null);
  if (error) return <div className="ck-page"><Vacio error icono="building-2" titulo={String(error)} extra={<Link className="ck-btn ck-btn--ghost" to="/empresas">Volver a Empresas</Link>} /></div>;
  if (!d) return <div className="ck-page"><div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div></div>;
  const e = d.empresa, s = d.stats, hc = e.cantidad_empleados, cob = coberturaEmp(s.vinculados, hc);
  const enviar = () => pedirEnvio({ tipo: 'empresas', origen: { todo: true, f: { empresa: String(id) } } });
  const pacs = d.pacientes.filter((p) => !buscar || `${p.nombre} ${p.codigo} ${p.cedula} ${p.cargo} ${p.area}`.toLowerCase().includes(buscar.toLowerCase()));
  const rrhh = e.contacto_email.split(/[;,\s]+/).filter(Boolean);
  return (
    <div className="ck-page emp-page ck-apilado">
      <div className="emp-ver-toolbar">
        <Link to="/empresas" className="ck-btn ck-btn--ghost"><Icono n="arrow-left" /> Volver</Link>
        <div className="ck-actions">
          {d.perm.correo && <Boton variante="primary" icono="mail" onClick={enviar}>Enviar evaluaciones</Boton>}
          {d.perm.reporte && <Link className="ck-btn ck-btn--ghost" to={api.reporteRuta(id)}><Icono n="chart-column" /> Reporte de salud</Link>}
          {d.perm.evaluaciones && <Link className="ck-btn ck-btn--ghost" to={`/evaluacion_medica?empresa=${id}`}><Icono n="stethoscope" /> Sus evaluaciones</Link>}
          {d.perm.editar && <Boton icono="pencil" onClick={() => setEditar(true)}>Editar</Boton>}
          <BotonIcono icono="ellipsis-vertical" etiqueta="Más acciones" onClick={(x) => menuEmpresa(x.currentTarget, e, d.perm, { editar: () => setEditar(true), ir: nav, alCambiar: () => nav('/empresas') })} />
        </div>
      </div>
      <section className="ck-card emp-hero" style={{ ['--k' as string]: colorEmp(id) }}>
        <span className="ck-pulse__shape" />
        <LogoEditable id={id} nombre={e.nombre} logo={e.logo} editar={d.perm.editar} />
        <div className="emp-hero__t">
          <h1 className="emp-hero__nombre">{e.nombre}</h1>
          {e.nombre_comercial && <div className="emp-hero__sub">{e.nombre_comercial}</div>}
          <div className="emp-hero__tags">
            <span className={`ck-tag ${e.activo ? 'ck-tag--ok' : 'ck-tag--warn'}`}>{e.activo ? 'Activa' : 'Inactiva'}</span>
            {e.sector && <span className="ck-tag"><Icono n="tag" /> {e.sector}</span>}
            {e.rnc && <span className="ck-code">RNC {e.rnc}</span>}
          </div>
        </div>
        <div className="emp-hero__kpis">
          <div className="emp-kpi"><b>{s.vinculados}</b><span>Empleados vinculados</span></div>
          <div className="emp-kpi"><b>{s.evaluaciones}</b><span>Evaluaciones</span><small>{s.finalizadas} finalizadas{s.borradores ? ` · ${s.borradores} borrador${s.borradores === 1 ? '' : 'es'}` : ''}</small></div>
          <div className="emp-kpi emp-kpi--ring"><span className="ck-ring" style={{ ['--ck-p' as string]: cob ?? 0 }}><b>{cob === null ? '—' : `${cob}%`}</b></span>
            <span>Cobertura<small>{hc ? `${s.vinculados} de ${hc} empleados` : 'Indica la plantilla en «Editar»'}</small></span></div>
          <div className="emp-kpi"><b className="emp-kpi__fecha">{e.ultima_eval ? fecha(e.ultima_eval) : '—'}</b><span>Última evaluación</span></div>
        </div>
      </section>
      <div className="emp-ver-grid">
        <section className="ck-card emp-ver-card">
          <h2 className="emp-ver-card__title"><span className="ck-sec__ico"><Icono n="contact-round" /></span> Datos de la empresa</h2>
          <div className="ck-kvgrid">
            <div className="ck-kv"><span>Contacto</span><b>{e.contacto_nombre || vacio}</b></div>
            <div className="ck-kv"><span>Cargo</span><b>{e.contacto_cargo || vacio}</b></div>
            <div className="ck-kv"><span>Teléfono</span><b>{e.telefono ? tel(e.telefono) : vacio}</b></div>
            <div className="ck-kv"><span>Correo</span><b>{e.email ? <a href={`mailto:${e.email}`}>{e.email}</a> : <span className="emp-warn"><Icono n="mail-x" /> Sin correo — agrégalo para enviarle los reportes</span>}</b></div>
            <div className="ck-kv"><span>Correo de RR. HH.</span><b>{rrhh.length ? rrhh.map((m, i) => <span key={m}>{i > 0 && ', '}<a href={`mailto:${m}`}>{m}</a></span>) : vacio}</b></div>
            <div className="ck-kv"><span>Teléfono del contacto</span><b>{e.contacto_telefono ? tel(e.contacto_telefono) : vacio}</b></div>
            <div className="ck-kv"><span>Plantilla (headcount)</span><b>{hc || vacio}</b></div>
            <div className="ck-kv"><span>Registrada</span><b>{e.creado_en ? fecha(e.creado_en) : '—'}</b></div>
            <div className="ck-kv ck-kv--wide"><span>Dirección</span><b>{e.direccion || vacio}</b></div>
          </div>
          {e.notas && <div className="emp-ver-notas"><Icono n="sticky-note" /> <span style={{ whiteSpace: 'pre-line' }}>{e.notas}</span></div>}
        </section>
        <section className="ck-card emp-ver-card">
          <h2 className="emp-ver-card__title"><span className="ck-sec__ico"><Icono n="hard-hat" /></span> Empleados vinculados <span className="emp-count">{s.vinculados}</span></h2>
          {!d.pacientes.length ? <p className="emp-ver-empty">Sin pacientes vinculados a esta empresa todavía. Se vinculan al registrar al paciente (paso Empresa) o en su ficha.</p> : <>
            {d.pacientes.length > 6 && <div className="ck-search emp-mini-buscar"><Icono n="search" /><input type="search" className="ck-input" placeholder="Buscar empleado, cargo o área…" value={buscar} onChange={(x) => setBuscar(x.target.value)} aria-label="Buscar empleado" /></div>}
            <div className="emp-mini-list">
              {pacs.map((p) => {
                const ini = p.nombre.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
                const det = [p.cargo, p.area].filter(Boolean).join(' · ');
                return <Link key={p.id} to={`/pacientes/${p.id}`} className="emp-mini-item"><span className="emp-mini-item__av">{ini}</span>
                  <span className="emp-mini-item__t">{p.nombre}{det && <small>{det}</small>}</span><span className="emp-mini-item__meta">{p.codigo}</span></Link>;
              })}
              {!pacs.length && <p className="emp-ver-empty">Nadie coincide con «{buscar}».</p>}
            </div>
          </>}
        </section>
        {d.perm.evaluaciones && <section className="ck-card emp-ver-card">
          <h2 className="emp-ver-card__title"><span className="ck-sec__ico"><Icono n="stethoscope" /></span> Evaluaciones realizadas <span className="emp-count">{s.evaluaciones}</span>
            {s.evaluaciones > 30 && <Link className="emp-ver-card__link" to={`/evaluacion_medica?empresa=${id}`}>Ver todas</Link>}</h2>
          {!d.evals.length ? <p className="emp-ver-empty">Sin evaluaciones registradas para esta empresa todavía.</p> : <div className="emp-mini-list">
            {d.evals.map((v) => { const es = ESTADOS[v.estado] ?? [v.estado, ''];
              return <Link key={v.id} to={`/evaluacion_medica/${v.id}`} className="emp-mini-item"><span className="emp-mini-item__t">{v.paciente}<small>{v.codigo}</small></span>
                <span className={`ck-tag ck-tag--${es[1]}`}>{es[0]}</span><span className="emp-mini-item__meta">{v.fecha ? fecha(v.fecha) : ''}</span></Link>; })}
          </div>}
        </section>}
        {d.perm.correo && <section className="ck-card emp-ver-card emp-ver-card--wide">
          <h2 className="emp-ver-card__title"><span className="ck-sec__ico"><Icono n="send" /></span> Correos enviados a esta empresa</h2>
          {!d.envios.length ? <p className="emp-ver-empty">Aún no se ha enviado ningún correo a esta empresa. Usa <b>Enviar evaluaciones</b>.</p> : <div className="emp-envios-wrap">
            <table className="emp-envios"><thead><tr><th>Fecha</th><th>Para</th><th>Asunto</th><th>Adjuntos</th><th>Resultado</th></tr></thead>
              <tbody>{d.envios.map((x, i) => (
                <tr key={i}><td className="emp-envios__fecha" data-label="Fecha">{x.fecha.split(' ')[0]!.split('-').reverse().join('/')} {x.fecha.split(' ')[1]}{x.por && <><br /><small>{x.por}</small></>}</td>
                  <td data-label="Para">{x.para}</td><td data-label="Asunto">{x.asunto}</td>
                  <td data-label="Adjuntos">{x.reporte && <span className="ck-tag ck-tag--info"><Icono n="chart-column" /> Reporte</span>} {x.evaluaciones > 0 && <span className="ck-tag ck-tag--viol"><Icono n="stethoscope" /> {x.evaluaciones} eval.</span>}{!x.reporte && !x.evaluaciones && vacio}</td>
                  <td data-label="Resultado">{x.ok ? <span className="ck-tag ck-tag--ok"><Icono n="circle-check" /> Enviado</span> : <span className="ck-tag ck-tag--danger" title={x.detalle}><Icono n="circle-x" /> Falló</span>}</td></tr>
              ))}</tbody></table></div>}
        </section>}
      </div>
      {d.perm.reporteEmitir && <EmitidosRs empresa={id} titulo="Reportes de salud emitidos" puedeCorreo={d.perm.correo} enviar={(rid, codigo) => setEnvioRs({ id: rid, codigo })} />}
      <ModalEnviarRs emitido={envioRs} onCerrar={() => setEnvioRs(null)} />
      <FormEmpresa abierto={editar} id={id} sectores={e.sector ? [e.sector] : []} onCerrar={() => setEditar(false)} onGuardado={() => setEditar(false)} />
      <EnviosEval />
    </div>
  );
}
