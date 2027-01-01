import { Suspense, lazy, useEffect, type ComponentType, type LazyExoticComponent } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { AREAS_CFG, AREA_HUB } from '@ecovita/shared';
import { Alternar, BotonEnlace, CabeceraPagina, Cargando, Pagina, PestanasGoo, Vacio, confirmar, type PestanaGoo } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { tituloPestana } from '@/marco/marca';
import * as api from './api';
import { EnEspera, Pendiente, SinPermiso } from './Paneles';

// cfg-nom: los ajustes de Nómina son sus mismas pantallas; llegan solo al abrir el área
const ConfigNomina = lazy(() => import('../nomina/ConfigNomina'));

/**
 * Cada sección llega sola al abrirla (M4 de Configuración, 26-dic-2026): el área abre con lo mínimo y la sección se
 * carga en su propio trozo. Al pasar o enfocar una pestaña (también al tocarla) se baja su sección, así cambiar de
 * pestaña no espera y no se gastan datos en lo que no se abre. La clave es la `tab` de la sección (o `items`, que comparte tab con Inventario).
 */
type Cargador = () => Promise<Record<string, unknown>>;
const CARGAS: Record<string, [Cargador, string]> = {
  hc: [() => import('./secciones/HistoriaClinica'), 'HistoriaClinica'], notaevolucion: [() => import('./secciones/NotaEvolucion'), 'NotaEvolucion'],
  certificados: [() => import('./secciones/Certificados'), 'Certificados'], evaluaciones: [() => import('./secciones/Evaluaciones'), 'Evaluaciones'],
  legales: [() => import('./secciones/Legales'), 'Legales'], pacs: [() => import('./secciones/Pacs'), 'Pacs'], ia: [() => import('./secciones/IaApis'), 'IaApis'],
  asistente: [() => import('./eco/AsistenteEco'), 'AsistenteEco'], inventario: [() => import('./secciones/Inventario'), 'Inventario'],
  metas: [() => import('./secciones/Metas'), 'Metas'], contactos: [() => import('./secciones/Contactos'), 'Contactos'], items: [() => import('./secciones/ItemsCfg'), 'ItemsCfg'],
  especialidades: [() => import('./secciones/Medicos'), 'Medicos'], seguridad: [() => import('./secciones/Seguridad'), 'Seguridad'],
  permisos: [() => import('./secciones/Permisos'), 'Permisos'], bitacora: [() => import('./bitacora/Bitacora'), 'Bitacora'],
  notificaciones: [() => import('./hub/Notificaciones'), 'Notificaciones'], smtp: [() => import('./hub/Smtp'), 'Smtp'],
  perfil_tributario: [() => import('./finanzas/PerfilTributario'), 'PerfilTributario'], impuestos: [() => import('./finanzas/Impuestos'), 'Impuestos'],
  comprobantes: [() => import('./finanzas/Comprobantes'), 'Comprobantes'], facturacion_electronica: [() => import('./finanzas/ecf/FacturacionElectronica'), 'FacturacionElectronica'],
  facturacion: [() => import('./finanzas/FacturacionCaja'), 'Facturacion'], caja: [() => import('./finanzas/FacturacionCaja'), 'Caja'],
  sucursales: [() => import('./finanzas/sucursales/Sucursales'), 'Sucursales'], compras: [() => import('./finanzas/ComprasCfg'), 'ComprasCfg'],
  contabilidad: [() => import('./finanzas/ContabilidadCfg'), 'ContabilidadCfg'],
};
const SECCION: Record<string, LazyExoticComponent<ComponentType>> = Object.fromEntries(Object.entries(CARGAS).map(([k, [f, n]]) =>
  [k, lazy(() => f().then((m) => ({ default: m[n] as ComponentType })))]));
const Empresa = lazy(() => import('./empresa/Empresa').then((m) => ({ default: m.Empresa })));
const claveDe = (x: { clave: string; tab: string }) => (x.clave === 'items' ? 'items' : x.tab);
const precargados = new Set<string>();

/**
 * Un área de Configuraciones (/configuracion/<area>?s=<seccion>): el encabezado del CRM «Configuraciones / sección» con
 * el ícono y el color de la pestaña activa, las pestañas del área en PestanasGoo (cada una con su color; las que no se
 * pueden configurar, con candado) y la vista de la sección, igual que en el CRM.
 */
export default function PaginaArea() {
  const { pathname } = useLocation();
  const a = [...AREAS_CFG, AREA_HUB].find((x) => pathname.startsWith(`/configuracion/${x.clave}`));
  const { datos: c } = useConsulta(api.CLAVE_CENTRO, api.centro, { mantener: true });
  const [sp, setSp] = useSearchParams();
  const s = a?.secciones.find((x) => x.clave === sp.get('s')) ?? a?.secciones[0];
  useEffect(() => { document.title = tituloPestana(a ? `${s?.titulo ?? a.titulo} · Configuración` : 'Configuración'); }, [a, s]);
  if (!a || !s) return <Pagina><Vacio icono="settings" titulo="Área no encontrada" detalle="Vuelve al centro de configuración desde el menú." /></Pagina>;

  const permitidas = c?.permitidas ?? [];
  const pest: PestanaGoo[] = a.secciones.map((x) => ({ valor: x.clave, etiqueta: x.titulo, icono: c && !permitidas.includes(x.tab) ? 'lock' : x.icono, color: x.color }));
  const cambiar = async (v: string) => {
    if (document.querySelector('[data-cfg-sucio]') && !(await confirmar({ title: 'Tienes cambios sin guardar', html: 'Si sales de esta sección, los cambios se pierden.', confirmButtonText: 'Salir sin guardar' })).isConfirmed) return;
    setSp((q) => { q.set('s', v); return q; }, { replace: true });
  };
  const puede = !c || permitidas.includes(s.tab);
  // Intención de abrir una pestaña (pasar, enfocar o tocar): se baja su sección antes del clic
  const intencion = (e: { target: EventTarget }) => {
    const v = (e.target as HTMLElement).closest<HTMLElement>('[data-v]')?.dataset.v, x = a.secciones.find((y) => y.clave === v);
    const k = x && claveDe(x);
    if (k && !precargados.has(k)) { precargados.add(k); void CARGAS[k]?.[0](); }
  };
  // Datos y logos / Firma y sello comparten borrador: cambiar entre ellas no pierde nada
  const elegir = (v: string) => (mismaForma(v) ? setSp((q) => { q.set('s', v); return q; }, { replace: true }) : void cambiar(v));
  const mismaForma = (v: string) => a.clave === 'empresa' && ['datos', 'identidad', 'firma'].includes(v) && ['datos', 'identidad', 'firma'].includes(s.clave);
  return (
    <Pagina>
      <CabeceraPagina icono={a.espera ? 'hourglass' : s.icono} sub={a.espera ? a.desc : s.desc}
        titulo={<>{a.titulo} <span className="mx-1 font-semibold text-muted-foreground" aria-hidden="true">/</span> <span className="text-muted-foreground">{a.espera ? 'En espera' : s.titulo}</span></>}
        acciones={<BotonEnlace variante="ghost" tamano="sm" icono="layout-grid" href="/configuracion">Centro</BotonEnlace>} />
      {a.espera ? <EnEspera a={a} /> : <>
        {/* PestanasGoo para 3 secciones o más; con 2, Alternar (reglas del kit) */}
        {a.secciones.length > 2 ? <div className="min-w-0" onPointerOver={intencion} onFocus={intencion}><PestanasGoo etiqueta={`Secciones de ${a.titulo}`} pestanas={pest} activa={s.clave} onCambiar={elegir} /></div>
          : a.secciones.length === 2 && <Alternar className="self-start" etiqueta={`Secciones de ${a.titulo}`} valor={s.clave} onCambiar={elegir} opciones={pest.map((p) => ({ valor: p.valor, etiqueta: p.etiqueta }))} />}
        {/* 24 px entre tarjetas, como entre los grupos de adentro (E2, auditoría del 31-dic-2026) */}
        <div role="tabpanel" className="bloques-diferidos flex min-w-0 flex-col gap-6">
          {!puede ? <SinPermiso s={s} permitidas={permitidas} />
            : a.clave === 'nomina' ? <Suspense fallback={<Cargando />}><ConfigNomina tab={s.tab} /></Suspense>
            : a.clave === 'empresa' ? <Suspense fallback={<Cargando />}><Empresa s={s} /></Suspense>
              : SECCION[claveDe(s)] ? <Suspense fallback={<Cargando />}><Vista c={SECCION[claveDe(s)]!} /></Suspense>
                  : <Pendiente s={s} />}
        </div>
      </>}
    </Pagina>
  );
}

function Vista({ c: C }: { c: ComponentType }) { return <C />; }
