import { Suspense, lazy, useState, type ReactNode } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Apilado, Boton, BotonEnlace, BotonIcono, Cargando, Pagina, PestanasGoo, Vacio, useYaAbierto, type PestanaGoo } from '@/kit';
import { useAuth } from '@/auth/AuthContext';
import { useConsulta } from '@/lib/consulta';
import { EnviosEval } from '../../evaluaciones/envios/Envios';
import { pedirEnvio } from '../../evaluaciones/envios/estado';
import { menuEmpresa } from '../acciones';
import * as api from '../api';
import { Cabecera } from './Cabecera';
import { Correos } from './Correos';
import { Datos } from './Datos';
import { DineroResumen } from './Dinero';
import { Empleados } from './Empleados';
import { Evaluaciones } from './Evaluaciones';
import { Finanzas } from './Finanzas';
import { Jornadas } from './Jornadas';
import { Salud } from './Salud';

// Los modales se bajan la primera vez que se abren (Parte B, M4: la ficha carga menos al entrar)
const FormEmpresa = lazy(() => import('../FormEmpresa').then((m) => ({ default: m.FormEmpresa })));
const EmitidosRs = lazy(() => import('../../reporte-salud/Emitidos').then((m) => ({ default: m.EmitidosRs })));
const ModalEnviarRs = lazy(() => import('../../reporte-salud/ModalEnviarRs').then((m) => ({ default: m.ModalEnviarRs })));

/**
 * Ficha de la empresa (plan de Empresas §3, Carlos 9-dic-2026): cabecera con logo y tarjetas de cifra, y las secciones en
 * pestañas: Resumen (datos y contacto), Empleados, Jornadas, Evaluaciones, Finanzas (tarifario y
 * cotizaciones), Reporte de salud y Correos. La pestaña va en ?tab=.
 */
export function PaginaFichaEmp() {
  const id = Number(useParams().id) || 0, nav = useNavigate();
  const [params] = useSearchParams();
  const { datos: d, error } = useConsulta(api.claveFicha(id), () => api.ficha(id), { frescoMs: 0 });
  const [tab, setTab] = useState(params.get('tab') ?? 'resumen');
  const [editar, setEditar] = useState(false);
  const { puede } = useAuth();
  const [envioRs, setEnvioRs] = useState<{ id: number; codigo: string } | null>(null);
  const yaForm = useYaAbierto(editar), yaRs = useYaAbierto(!!envioRs);
  if (error) return <Pagina><Vacio error icono="building-2" titulo={String(error)} extra={<BotonEnlace variante="ghost" icono="arrow-left" href="/empresas">Volver a Empresas</BotonEnlace>} /></Pagina>;
  if (!d) return <Pagina><Cargando n={3} /></Pagina>;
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
  const panel = (t: string, el: ReactNode) => <Apilado como="section" role="tabpanel" aria-label={pestanas.find((p) => p.valor === t)?.etiqueta}>{el}</Apilado>;
  return (
    <Pagina>
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <BotonEnlace variante="ghost" icono="arrow-left" href="/empresas">Volver</BotonEnlace>
        <div className="flex flex-wrap items-center gap-2">
          {d.perm.correo && <Boton icono="mail" onClick={enviar}>Enviar evaluaciones</Boton>}
          {d.perm.reporte && <BotonEnlace variante="ghost" icono="chart-column" href={api.reporteRuta(id)}>Reporte de salud</BotonEnlace>}
          {d.perm.editar && <Boton icono="pencil" onClick={() => setEditar(true)}>Editar</Boton>}
          <BotonIcono icono="ellipsis-vertical" etiqueta="Más acciones" onClick={(x) => menuEmpresa(x.currentTarget, e, d.perm, { editar: () => setEditar(true), ir: nav, alCambiar: () => nav('/empresas'), enFicha: true })} />
        </div>
      </div>
      <Cabecera d={d} ir={setTab} />
      <PestanasGoo pestanas={pestanas} activa={activa} onCambiar={setTab} url="tab" etiqueta="Secciones de la empresa"
        paneles={{
          resumen: panel('resumen', <>{d.perm.pacientes && <Salud id={id} ir={() => setTab('empleados')} />}
            {puede('puede_ver_facturas') && <DineroResumen id={id} ir={() => setTab('finanzas')} />}<Datos d={d} /></>),
          empleados: panel('empleados', d.perm.pacientes ? <Empleados d={d} id={id} crearEval={puede('puede_crear_evaluaciones')}
            agendar={puede('puede_crear_citas') && puede('puede_ver_citas')} alAgendar={() => setTab('jornadas')} /> : <Vacio icono="lock" titulo="Sin permiso para ver pacientes" />),
          jornadas: panel('jornadas', <Jornadas id={id} correo={d.perm.correo} irEmpleados={() => setTab('empleados')} />),
          evaluaciones: panel('evaluaciones', <Evaluaciones d={d} id={id} />),
          finanzas: panel('finanzas', <Finanzas id={id} />),
          reporte: panel('reporte', <Suspense fallback={<Cargando n={2} />}><EmitidosRs empresa={id} titulo="Reportes de salud emitidos" puedeCorreo={d.perm.correo} enviar={(rid, codigo) => setEnvioRs({ id: rid, codigo })}
            vacio={<Vacio icono="chart-column" titulo="Todavía no hay reportes de salud emitidos" detalle="Se emiten desde el Reporte de salud, con la firma y el QR."
              extra={d.perm.reporte ? <BotonEnlace variante="ghost" icono="chart-column" href={api.reporteRuta(id)}>Abrir el Reporte de salud</BotonEnlace> : undefined} />} /></Suspense>),
          correos: panel('correos', <Correos d={d} enviar={enviar} />),
        }} />
      <Suspense fallback={null}>
        {yaRs && <ModalEnviarRs emitido={envioRs} onCerrar={() => setEnvioRs(null)} />}
        {yaForm && <FormEmpresa abierto={editar} id={id} sectores={e.sector ? [e.sector] : []} onCerrar={() => setEditar(false)} onGuardado={() => setEditar(false)} />}
      </Suspense>
      <EnviosEval />
    </Pagina>
  );
}
