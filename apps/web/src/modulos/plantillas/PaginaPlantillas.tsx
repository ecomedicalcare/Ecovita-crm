import { Suspense, lazy, useEffect } from 'react';
import { tituloPestana } from '@/marco/marca';
import { SECCIONES_CORREO } from '@ecovita/shared';
import { useSearchParams } from 'react-router-dom';
import { Boton, CabeceraPagina, Cargando, Cifras, Pagina, PestanasGoo, Vacio, confirmar, nf, type Cifra, type PestanaGoo, Reintentar } from '@/kit';
import { useAuth } from '@/auth/AuthContext';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';
import { CorreoCert } from './CorreoCert';
import { SeccionEnvio } from './envio/Envio';
import { SeccionRecibo } from './envio/Recibo';
import { NOMBRE_PAPEL, SeccionReglas } from './reglas/Reglas';
import { SeccionTipos } from './tipos/Tipos';
import { useBorrador } from './useBorrador';
import { puedeSalir } from './correos/estado';
import { disenoSucio } from '../certificados/plantillas/diseno/sucio';
const SeccionCorreos = lazy(() => import('./correos/SeccionCorreos'));
const SeccionHoja = lazy(() => import('./hoja/SeccionHoja').then((m) => ({ default: m.SeccionHoja })));
// doc-2b (Carlos, 18-dic-2026): los editores de certificados y médico-legales viven aquí (antes, en su módulo)
const PlantillasCert = lazy(() => import('../certificados/plantillas/PaginaPlantillas'));
const PlantillasLegales = lazy(() => import('../medicolegal/plantillas/PaginaPlantillasDl'));

/**
 * Documentos médicos › Plantillas. Reemplaza Configuraciones › Indicación médica del CRM (configuracion.php?tab=
 * indicaciones, configuracion-indicaciones.js y guardar_indicaciones) y reúne las plantillas de Certificados y
 * Médico-legales. Pestañas según el permiso de cada quien; los cambios de Indicación médica se guardan juntos.
 */
export default function PaginaPlantillas() {
  const { puede } = useAuth();
  const im = puede('puede_configurar_sistema') && puede('puede_cfg_indicaciones');
  const cert = puede('puede_editar_certificados'), leg = puede('puede_gestionar_plantillas_doc');
  // doc-4a/4b: el diseño de la hoja del informe de PACS, la evaluación y los médico-legales, con el permiso de su módulo
  const hoja = im || puede('puede_cfg_pacs') || puede('puede_cfg_evaluaciones') || (leg && puede('puede_ver_documentos_legales'));
  // doc-5a: Correos aparece si puede editar al menos un módulo con correo (Certificados, Recetas y órdenes, Facturas)
  const correos = Object.values(SECCIONES_CORREO).some((x) => x.permisos.every((p) => puede(p)));
  const { datos: d, error, recargar } = useConsulta(api.CLAVE_IM, api.datos, { mantener: true, activa: im });
  const { datos: r } = useConsulta(api.CLAVE_RES, api.resumen, { mantener: true });
  const b = useBorrador(d);
  const [sp, setSp] = useSearchParams();

  const pest: PestanaGoo[] = [
    ...(im ? [{ valor: 'tipos', etiqueta: 'Recetas y órdenes', icono: 'layers', contador: b.pls.filter((p) => !p.borrar).length || undefined }, { valor: 'reglas', etiqueta: 'Reglas y papel', icono: 'list-checks' },
      { valor: 'hoja', etiqueta: 'Diseño de la hoja', icono: 'layout-template' },
      { valor: 'envio', etiqueta: 'Enviar al paciente', icono: 'send' }, { valor: 'recibo', etiqueta: 'Ticket de acceso', icono: 'qr-code' }] : []),
    ...(hoja && !im ? [{ valor: 'hoja', etiqueta: 'Diseño de la hoja', icono: 'layout-template' }] : []),
    ...(cert ? [{ valor: 'certificados', etiqueta: 'Certificados', icono: 'scroll-text' }] : []),
    ...(leg ? [{ valor: 'legales', etiqueta: 'Médico-legales', icono: 'file-signature', contador: r?.legales?.activas }] : []),
    ...(correos ? [{ valor: 'correos', etiqueta: 'Correos', icono: 'mail' }] : []),
  ];
  const activa = pest.some((p) => p.valor === sp.get('pestana')) ? sp.get('pestana')! : pest[0]?.valor ?? '';
  const cambiar = async (v: string) => {
    if (b.cambios && ['certificados', 'legales', 'correos'].includes(v) && !(await confirmar({ title: 'Tienes cambios sin guardar', html: 'Se guardan con el botón «Guardar». ¿Cambiar de pestaña igual? Los cambios siguen aquí mientras no salgas.',
      confirmButtonText: 'Cambiar' })).isConfirmed) return;
    if (activa === 'correos' && !(await puedeSalir())) return;
    if (['certificados', 'hoja'].includes(activa) && disenoSucio() && !(await confirmar({ title: 'El diseño tiene cambios sin guardar',
      html: 'Si cambias de pestaña se pierden. Guárdalos antes con «Guardar borrador».', confirmButtonText: 'Cambiar y descartar' })).isConfirmed) return;
    // BTN-003: el correo y la sección solo viven en la pestaña Correos
    setSp((s) => { s.set('pestana', v); if (v !== 'correos') { s.delete('correo'); s.delete('seccion'); } s.delete('editar'); return s; }, { replace: true });
  };
  useEffect(() => { document.title = tituloPestana('Plantillas'); }, []);
  // Ctrl/⌘ S guarda (como enviar el formulario del CRM)
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's' && b.cambios) { e.preventDefault(); void b.guardar(api.datos); } };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [b]);

  if (!pest.length) return <Pagina><Vacio icono="lock" titulo="Sin acceso a plantillas" detalle="Pide al superadministrador el permiso de Indicación médica, Certificados, Médico-legales o de configurar PACS o Evaluaciones." /></Pagina>;
  const enIm = ['tipos', 'reglas', 'envio', 'recibo'].includes(activa);
  const tipos = b.pls.filter((p) => !p.borrar);
  // doc-2b: las cifras de recetas solo en sus pestañas (no en Certificados, Médico-legales ni Correos)
  const cifras: Cifra[] = d && b.aj ? [
    { icono: 'pill', etiqueta: `este mes · ${nf(d.pulso.recetas)} receta${d.pulso.recetas === 1 ? '' : 's'}, ${nf(d.pulso.vigentes)} vigentes`, valor: nf(d.pulso.mes) },
    { icono: 'calendar-clock', etiqueta: 'Vigencia', valor: `${b.aj.indicacion_vigencia_dias} días`, dato: true, titulo: 'Desde la fecha de emisión' },
    { icono: 'file', etiqueta: 'Papel', valor: NOMBRE_PAPEL[b.aj.indicacion_pdf_formato], dato: true, titulo: 'Para imprimir y descargar' },
    { icono: 'layers', etiqueta: `tipos · ${tipos.filter((p) => !p.activo).length} apagado(s)`, valor: tipos.length },
  ] : [];
  return (
    <Pagina clase="pb-24">
      <CabeceraPagina icono="layout-template" titulo="Plantillas"
        sub="Los tipos de receta y orden con su color y sus fichas, las reglas al emitir, el papel del PDF, los mensajes al paciente y el ticket de acceso al portal. También las plantillas de certificados y médico-legales, y los correos al paciente." />
      <PestanasGoo etiqueta="Secciones de Plantillas" pestanas={pest} activa={activa} onCambiar={(v) => void cambiar(v)} />
      {enIm && cifras.length > 0 && <Cifras cifras={cifras} etiqueta="Este mes" />}
      <div role="tabpanel" className="min-w-0">
        {enIm && error && !d && <Vacio icono="triangle-alert" error titulo="No se pudo cargar" detalle={String(error)} extra={<Reintentar fn={recargar} />} />}
        {enIm && !error && (!d || !b.aj) && <Cargando />}
        {enIm && d && b.aj && <>
          {activa === 'tipos' && <SeccionTipos d={d} b={b} />}
          {activa === 'reglas' && <SeccionReglas d={d} b={b} />}
          {activa === 'envio' && <SeccionEnvio d={d} b={b} />}
          {activa === 'recibo' && <SeccionRecibo d={d} b={b} />}
        </>}
        <Suspense fallback={<Cargando n={2} />}>
          {activa === 'hoja' && (!im || d) && <SeccionHoja d={d ?? null} />}
          {activa === 'certificados' && <div className="flex flex-col gap-6"><PlantillasCert /><CorreoCert /></div>}
          {activa === 'legales' && <PlantillasLegales />}
          {activa === 'correos' && <SeccionCorreos />}
        </Suspense>
      </div>
      {im && b.cambios > 0 && (
        <div className="fixed bottom-4 left-1/2 z-40 flex max-w-11/12 -translate-x-1/2 items-center gap-2 rounded-full border border-border bg-card/90 py-2 pr-2 pl-4 text-sm font-semibold shadow-lg backdrop-blur-md animable:animate-sube" role="region" aria-label="Cambios sin guardar">
          <span className="flex items-center gap-2 whitespace-nowrap max-sm:hidden"><i className="size-2 rounded-full bg-aviso" /> {b.cambios === 1 ? '1 cambio sin guardar' : `${b.cambios} cambios sin guardar`}</span>
          <Boton variante="ghost" tamano="sm" icono="undo-2" onClick={b.descartar} disabled={b.guardando}>Descartar</Boton>
          <Boton variante="primary" tamano="sm" icono="save" ocupado={b.guardando} onClick={() => void b.guardar(api.datos)}>Guardar</Boton>
        </div>)}
    </Pagina>
  );
}
