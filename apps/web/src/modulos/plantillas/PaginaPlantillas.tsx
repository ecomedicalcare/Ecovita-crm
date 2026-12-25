import { Suspense, lazy, useEffect } from 'react';
import { SECCIONES_CORREO } from '@ecovita/shared';
import { useSearchParams } from 'react-router-dom';
import { Boton, Icono, PestanasGoo, Vacio, confirmar, nf, type PestanaGoo } from '@/kit';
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
import './plantillas.css';
import './plantillas-2.css';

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
  const { datos: d, error } = useConsulta(api.CLAVE_IM, api.datos, { mantener: true, activa: im });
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
  useEffect(() => { document.title = 'Plantillas · Ecognia'; }, []);
  // Ctrl/⌘ S guarda (como enviar el formulario del CRM)
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's' && b.cambios) { e.preventDefault(); void b.guardar(api.datos); } };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [b]);

  if (!pest.length) return <div className="ck-page"><Vacio icono="lock" titulo="Sin acceso a plantillas" detalle="Pide al superadministrador el permiso de Indicación médica, Certificados, Médico-legales o de configurar PACS o Evaluaciones." /></div>;
  const enIm = ['tipos', 'reglas', 'envio', 'recibo'].includes(activa);
  return (
    <div className="ck-page ck-apilado pl-page">
      <header className="ck-header">
        <div><h1 className="ck-title"><span className="ck-title__ico"><Icono n="layout-template" /></span> Plantillas</h1>
          <p className="ck-sub">Los tipos de receta y orden con su color y sus fichas, las reglas al emitir, el papel del PDF, los mensajes al paciente y el ticket de acceso al portal. También las plantillas de certificados y médico-legales, y los correos al paciente.</p></div>
      </header>
      <PestanasGoo className="pl-tabs" etiqueta="Secciones de Plantillas" pestanas={pest} activa={activa} onCambiar={(v) => void cambiar(v)} />
      {/* doc-2b: las cifras de recetas solo en sus pestañas (no en Certificados, Médico-legales ni Correos) */}
      {enIm && d && b.aj && (
        <section className="pl-hero" aria-label="Este mes">
          <div className="pl-hero__rx"><span aria-hidden="true">℞</span><div><small>Este mes</small><b>{nf(d.pulso.mes)}</b><em>{nf(d.pulso.recetas)} receta{d.pulso.recetas === 1 ? '' : 's'} · {nf(d.pulso.vigentes)} vigentes</em></div></div>
          <div><small>Vigencia</small><b>{b.aj.indicacion_vigencia_dias} días</b><em>desde la fecha de emisión</em></div>
          <div><small>Papel</small><b>{NOMBRE_PAPEL[b.aj.indicacion_pdf_formato]}</b><em>para imprimir y descargar</em></div>
          <div><small>Tipos</small><b>{b.pls.filter((p) => !p.borrar).length}</b><em>{b.pls.filter((p) => !p.borrar && !p.activo).length} apagado(s)</em></div>
        </section>)}
      <div role="tabpanel" className="pl-panel">
        {enIm && error && !d && <Vacio icono="triangle-alert" error titulo="No se pudo cargar" detalle={String(error)} />}
        {enIm && !error && (!d || !b.aj) && <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>}
        {enIm && d && b.aj && <>
          {activa === 'tipos' && <SeccionTipos d={d} b={b} />}
          {activa === 'reglas' && <SeccionReglas d={d} b={b} />}
          {activa === 'envio' && <SeccionEnvio d={d} b={b} />}
          {activa === 'recibo' && <SeccionRecibo d={d} b={b} />}
        </>}
        <Suspense fallback={<div className="eco-esqueleto" aria-busy="true"><i /><i /></div>}>
          {activa === 'hoja' && (!im || d) && <SeccionHoja d={d ?? null} />}
          {activa === 'certificados' && <div className="flex flex-col gap-6"><PlantillasCert /><CorreoCert /></div>}
          {activa === 'legales' && <PlantillasLegales />}
          {activa === 'correos' && <SeccionCorreos />}
        </Suspense>
      </div>
      {im && b.cambios > 0 && (
        <div className="pl-guardar" role="region" aria-label="Cambios sin guardar">
          <span><i className="pl-guardar__punto" /> {b.cambios === 1 ? '1 cambio sin guardar' : `${b.cambios} cambios sin guardar`}</span>
          <Boton variante="ghost" tamano="sm" icono="undo-2" onClick={b.descartar} disabled={b.guardando}>Descartar</Boton>
          <Boton variante="primary" tamano="sm" icono="save" ocupado={b.guardando} onClick={() => void b.guardar(api.datos)}>Guardar</Boton>
        </div>)}
    </div>
  );
}
