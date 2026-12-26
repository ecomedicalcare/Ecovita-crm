import { Suspense, lazy, useEffect } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { AREAS_CFG, AREA_HUB } from '@ecovita/shared';
import { Alternar, BotonEnlace, CabeceraPagina, Cargando, Pagina, PestanasGoo, Vacio, confirmar, type PestanaGoo } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { tituloPestana } from '@/marco/marca';
import * as api from './api';
import { Empresa } from './empresa/Empresa';
import { Certificados } from './secciones/Certificados';
import { Evaluaciones } from './secciones/Evaluaciones';
import { Legales } from './secciones/Legales';
import { HistoriaClinica } from './secciones/HistoriaClinica';
import { Inventario } from './secciones/Inventario';
import { Metas } from './secciones/Metas';
import { Contactos } from './secciones/Contactos';
import { ItemsCfg } from './secciones/ItemsCfg';
import { Medicos } from './secciones/Medicos';
import { Pacs } from './secciones/Pacs';
import { IaApis } from './secciones/IaApis';
import { AsistenteEco } from './eco/AsistenteEco';
import { Seguridad } from './secciones/Seguridad';
import { Permisos } from './secciones/Permisos';
import { Bitacora } from './bitacora/Bitacora';
import { Notificaciones } from './hub/Notificaciones';
import { Smtp } from './hub/Smtp';
import { Comprobantes } from './finanzas/Comprobantes';
import { ComprasCfg } from './finanzas/ComprasCfg';
import { Sucursales } from './finanzas/sucursales/Sucursales';
import { ContabilidadCfg } from './finanzas/ContabilidadCfg';
import { FacturacionElectronica } from './finanzas/ecf/FacturacionElectronica';
import { Caja, Facturacion } from './finanzas/FacturacionCaja';
import { Impuestos } from './finanzas/Impuestos';
import { PerfilTributario } from './finanzas/PerfilTributario';
import { NotaEvolucion } from './secciones/NotaEvolucion';
import { EnEspera, Pendiente, SinPermiso } from './Paneles';

// cfg-nom: los ajustes de Nómina son sus mismas pantallas; llegan solo al abrir el área
const ConfigNomina = lazy(() => import('../nomina/ConfigNomina'));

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
    if (document.querySelector('[data-cfg-sucio]') && !(await confirmar({ title: 'Tienes cambios sin guardar', html: 'Si cambias de sección se pierden. ¿Cambiar igual?', confirmButtonText: 'Cambiar' })).isConfirmed) return;
    setSp((q) => { q.set('s', v); return q; }, { replace: true });
  };
  const puede = !c || permitidas.includes(s.tab);
  // Datos y logos / Firma y sello comparten borrador: cambiar entre ellas no pierde nada
  const elegir = (v: string) => (mismaForma(v) ? setSp((q) => { q.set('s', v); return q; }, { replace: true }) : void cambiar(v));
  const mismaForma = (v: string) => a.clave === 'empresa' && ['datos', 'identidad', 'firma'].includes(v) && ['datos', 'identidad', 'firma'].includes(s.clave);
  return (
    <Pagina>
      <CabeceraPagina icono={a.espera ? 'hourglass' : s.icono} sub={a.espera ? a.desc : s.desc}
        titulo={<>{a.titulo} <span className="mx-0.5 font-semibold text-muted-foreground" aria-hidden="true">/</span> <span className="text-muted-foreground">{a.espera ? 'En espera' : s.titulo}</span></>}
        acciones={<BotonEnlace variante="ghost" tamano="sm" icono="layout-grid" href="/configuracion">Centro</BotonEnlace>} />
      {a.espera ? <EnEspera a={a} /> : <>
        {/* PestanasGoo para 3 secciones o más; con 2, Alternar (reglas del kit) */}
        {a.secciones.length > 2 ? <PestanasGoo etiqueta={`Secciones de ${a.titulo}`} pestanas={pest} activa={s.clave} onCambiar={elegir} />
          : a.secciones.length === 2 && <Alternar className="self-start" etiqueta={`Secciones de ${a.titulo}`} valor={s.clave} onCambiar={elegir} opciones={pest.map((p) => ({ valor: p.valor, etiqueta: p.etiqueta }))} />}
        <div role="tabpanel" className="flex min-w-0 flex-col gap-4">
          {!puede ? <SinPermiso s={s} permitidas={permitidas} />
            : a.clave === 'nomina' ? <Suspense fallback={<Cargando />}><ConfigNomina tab={s.tab} /></Suspense>
            : a.clave === 'empresa' ? <Empresa s={s} />
              : s.tab === 'hc' ? <HistoriaClinica />
                : s.tab === 'notaevolucion' ? <NotaEvolucion />
                  : s.tab === 'certificados' ? <Certificados />
                    : s.tab === 'evaluaciones' ? <Evaluaciones />
                      : s.tab === 'legales' ? <Legales />
                        : s.tab === 'pacs' ? <Pacs />
                          : s.tab === 'ia' ? <IaApis />
                          : s.tab === 'asistente' ? <AsistenteEco />
                          : s.tab === 'inventario' ? <Inventario />
                          : s.tab === 'metas' ? <Metas />
                          : s.tab === 'contactos' ? <Contactos />
                          : s.clave === 'items' ? <ItemsCfg />
                            : s.tab === 'especialidades' ? <Medicos />
                              : s.tab === 'seguridad' ? <Seguridad />
                                : s.tab === 'permisos' ? <Permisos />
                                  : s.tab === 'bitacora' ? <Bitacora />
                                    : s.tab === 'notificaciones' ? <Notificaciones />
                                      : s.tab === 'smtp' ? <Smtp />
                                        : s.tab === 'perfil_tributario' ? <PerfilTributario />
                                          : s.tab === 'impuestos' ? <Impuestos />
                                            : s.tab === 'comprobantes' ? <Comprobantes />
                                              : s.tab === 'facturacion_electronica' ? <FacturacionElectronica />
                                                : s.tab === 'facturacion' ? <Facturacion /> : s.tab === 'sucursales' ? <Sucursales /> : s.tab === 'caja' ? <Caja /> : s.tab === 'compras' ? <ComprasCfg /> : s.tab === 'contabilidad' ? <ContabilidadCfg />
                  : <Pendiente s={s} />}
        </div>
      </>}
    </Pagina>
  );
}
