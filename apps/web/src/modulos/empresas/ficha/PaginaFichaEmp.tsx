import { useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Boton, BotonIcono, Icono, PestanasGoo, Vacio, type PestanaGoo } from '@/kit';
import { useAuth } from '@/auth/AuthContext';
import { useConsulta } from '@/lib/consulta';
import { EnviosEval } from '../../evaluaciones/envios/Envios';
import { pedirEnvio } from '../../evaluaciones/envios/estado';
import { menuEmpresa } from '../acciones';
import * as api from '../api';
import { FormEmpresa } from '../FormEmpresa';
import { EmitidosRs } from '../../reporte-salud/Emitidos';
import { ModalEnviarRs } from '../../reporte-salud/ModalEnviarRs';
import { Cabecera } from './Cabecera';
import { Correos } from './Correos';
import { Datos } from './Datos';
import { DineroResumen } from './Dinero';
import { Empleados } from './Empleados';
import { Evaluaciones } from './Evaluaciones';
import { Finanzas } from './Finanzas';
import { Jornadas } from './Jornadas';
import { NominasRecibidas } from './NominasRecibidas';
import { PortalEmpresa } from './Portal';
import { Salud } from './Salud';

/**
 * Ficha de la empresa (plan de Empresas §3, Carlos 9-dic-2026): cabecera con logo y tarjetas de cifra, y las secciones en
 * pestañas: Resumen (datos y contacto), Empleados, Jornadas, Evaluaciones, Finanzas (tarifario y
 * cotizaciones), Reporte de salud y Correos. La pestaña va en ?tab=. empresas-7: el portal de la empresa en Resumen y
 * la nómina que envía por el portal, por revisar, encima de Empleados.
 */
export function PaginaFichaEmp() {
  const id = Number(useParams().id) || 0, nav = useNavigate();
  const [params] = useSearchParams();
  const { datos: d, error } = useConsulta(api.claveFicha(id), () => api.ficha(id), { frescoMs: 0 });
  const [tab, setTab] = useState(params.get('tab') ?? 'resumen');
  const [editar, setEditar] = useState(false);
  const { puede } = useAuth();
  const [envioRs, setEnvioRs] = useState<{ id: number; codigo: string } | null>(null);
  if (error) return <div className="ck-page"><Vacio error icono="building-2" titulo={String(error)} extra={<Link className="ck-btn ck-btn--ghost" to="/empresas">Volver a Empresas</Link>} /></div>;
  if (!d) return <div className="ck-page"><div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div></div>;
  const e = d.empresa;
  const enviar = () => pedirEnvio({ tipo: 'empresas', origen: { todo: true, f: { empresa: String(id) } } });
  const pestanas = ([
    { valor: 'resumen', etiqueta: 'Resumen', icono: 'building-2' },
    { valor: 'empleados', etiqueta: 'Empleados', icono: 'hard-hat', contador: d.stats.vinculados },
    d.perm.pacientes && puede('puede_ver_citas') && { valor: 'jornadas', etiqueta: 'Jornadas', icono: 'calendar-range' },
    d.perm.evaluaciones && { valor: 'evaluaciones', etiqueta: 'Evaluaciones', icono: 'stethoscope', contador: d.stats.evaluaciones,
      aviso: d.stats.borradores ? 'warn' as const : undefined },
    puede('puede_ver_facturas') && { valor: 'finanzas', etiqueta: 'Finanzas', icono: 'wallet' },
    d.perm.reporteEmitir && { valor: 'reporte', etiqueta: 'Reporte de salud', icono: 'chart-column' },
    d.perm.correo && { valor: 'correos', etiqueta: 'Correos', icono: 'send', contador: d.envios.length, aviso: d.envios.some((x) => !x.ok) ? 'danger' as const : undefined },
  ] as (PestanaGoo | false)[]).filter((p): p is PestanaGoo => !!p);
  const activa = pestanas.some((p) => p.valor === tab) ? tab : 'resumen';
  const panel = (t: string, el: ReactNode) => <section role="tabpanel" aria-label={pestanas.find((p) => p.valor === t)?.etiqueta} className="ck-apilado">{el}</section>;
  return (
    <div className="ck-page ck-apilado">
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <Link to="/empresas" className="ck-btn ck-btn--ghost"><Icono n="arrow-left" /> Volver</Link>
        <div className="ck-actions">
          {d.perm.correo && <Boton variante="primary" icono="mail" onClick={enviar}>Enviar evaluaciones</Boton>}
          {d.perm.reporte && <Link className="ck-btn ck-btn--ghost" to={api.reporteRuta(id)}><Icono n="chart-column" /> Reporte de salud</Link>}
          {d.perm.editar && <Boton icono="pencil" onClick={() => setEditar(true)}>Editar</Boton>}
          <BotonIcono icono="ellipsis-vertical" etiqueta="Más acciones" onClick={(x) => menuEmpresa(x.currentTarget, e, d.perm, { editar: () => setEditar(true), ir: nav, alCambiar: () => nav('/empresas') })} />
        </div>
      </div>
      <Cabecera d={d} ir={setTab} />
      <PestanasGoo pestanas={pestanas} activa={activa} onCambiar={setTab} url="tab" etiqueta="Secciones de la empresa"
        paneles={{
          resumen: panel('resumen', <>{d.perm.pacientes && <Salud id={id} ir={() => setTab('empleados')} />}
            {puede('puede_ver_facturas') && <DineroResumen id={id} ir={() => setTab('finanzas')} />}<Datos d={d} />
            {d.perm.editar && <PortalEmpresa id={id} />}</>),
          empleados: panel('empleados', d.perm.pacientes ? <>{d.perm.editar && <NominasRecibidas id={id} nombre={e.nombre} />}<Empleados d={d} id={id} crearEval={puede('puede_crear_evaluaciones')}
            agendar={puede('puede_crear_citas') && puede('puede_ver_citas')} alAgendar={() => setTab('jornadas')} /></> : <Vacio icono="lock" titulo="Sin permiso para ver pacientes" />),
          jornadas: panel('jornadas', <Jornadas id={id} correo={d.perm.correo} irEmpleados={() => setTab('empleados')} />),
          evaluaciones: panel('evaluaciones', <Evaluaciones d={d} id={id} />),
          finanzas: panel('finanzas', <Finanzas id={id} />),
          reporte: panel('reporte', <EmitidosRs empresa={id} titulo="Reportes de salud emitidos" puedeCorreo={d.perm.correo} enviar={(rid, codigo) => setEnvioRs({ id: rid, codigo })} />),
          correos: panel('correos', <Correos d={d} enviar={enviar} />),
        }} />
      <ModalEnviarRs emitido={envioRs} onCerrar={() => setEnvioRs(null)} />
      <FormEmpresa abierto={editar} id={id} sectores={e.sector ? [e.sector] : []} onCerrar={() => setEditar(false)} onGuardado={() => setEditar(false)} />
      <EnviosEval />
    </div>
  );
}
