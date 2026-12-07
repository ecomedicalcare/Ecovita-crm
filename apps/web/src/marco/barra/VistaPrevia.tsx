import { cn } from '@/lib/utils';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Icono, IconoLucide } from '@/kit';

/**
 * Vista previa de módulos (sidebar.js › abrirModulePreview): «Sin acceso» explica cómo pedir permiso; las fases
 * futuras muestran descripción, funciones, fecha estimada y «Avisarme» (localStorage «notifIntereses»).
 */
const ROADMAP: Record<string, { eta: string; desc: string; features: string[] }> = {
  laboratorio: { eta: 'Q2 2026', desc: 'Gestión integral de órdenes de laboratorio, resultados y seguimiento por paciente.',
    features: ['Órdenes de laboratorio desde la Historia Clínica', 'Recepción de resultados digitales', 'Alertas de valores críticos', 'Integración con laboratorios externos', 'Historial de resultados por paciente'] },
  hospitalizacion: { eta: 'Q3 2026', desc: 'Hospitalización, urgencias y control de camas en tiempo real.',
    features: ['Récord completo de hospitalizaciones', 'Urgencias con triaje', 'Control de sala de partos', 'Camas disponibles en tiempo real', 'Procesos quirúrgicos pre y post operatorio'] },
  ars: { eta: 'Q2 2026', desc: 'Reclamaciones y autorizaciones con aseguradoras de salud (ARS).',
    features: ['Afiliaciones ARS por paciente', 'Solicitudes de autorización previa', 'Reclamaciones electrónicas', 'Seguimiento del estado de cada reclamación', 'Conciliación con pagos recibidos'] },
  cxc: { eta: 'Q3 2026', desc: 'Cuentas por cobrar a pacientes y ARS.', features: ['Estados de cuenta por paciente', 'Seguimiento de pagos pendientes', 'Conciliación con ARS'] },
  cxp: { eta: 'Q3 2026', desc: 'Cuentas por pagar a proveedores.', features: ['Registro de facturas de proveedores', 'Calendario de pagos', 'Historial por proveedor'] },
};
/** Etiqueta del módulo próximo: dice cuándo llega, no la fase interna del plan (TXT-033); color de texto legible (TOK-010). */
const FASE: Record<string, { label: string; clase: string }> = {
  f1: { label: 'Próxima entrega', clase: 'text-info-texto' }, f2: { label: 'Próxima entrega', clase: 'text-info-texto' },
  f3: { label: 'Más adelante', clase: 'text-muted-foreground' }, f4: { label: 'Más adelante', clase: 'text-muted-foreground' },
};

export interface Previa {
  id: string;
  nombre: string;
  icono: string;
  /** null = «Sin acceso». */
  fase: string | null;
  volver: HTMLElement | null;
}

const leerIntereses = (): string[] => {
  try {
    const v = JSON.parse(localStorage.getItem('notifIntereses') ?? '[]') as unknown;
    return Array.isArray(v) ? (v as string[]) : [];
  } catch {
    return [];
  }
};

export function VistaPrevia({ previa, cerrar }: { previa: Previa | null; cerrar: () => void }) {
  const [abierta, setAbierta] = useState(false);
  const [avisado, setAvisado] = useState<'no' | 'ya' | 'nuevo'>('no');
  const cerrarRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!previa) return;
    setAvisado(leerIntereses().includes(previa.id) ? 'ya' : 'no');
    const r = requestAnimationFrame(() => setAbierta(true));
    const t = window.setTimeout(() => cerrarRef.current?.focus(), 30);
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && salir();
    document.addEventListener('keydown', esc);
    return () => {
      cancelAnimationFrame(r);
      window.clearTimeout(t);
      document.removeEventListener('keydown', esc);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previa]);

  if (!previa) return null;
  const salir = () => {
    setAbierta(false);
    window.setTimeout(cerrar, 180);
    previa.volver?.focus();
  };
  const sinAcceso = previa.fase === null;
  const fc = previa.fase ? FASE[previa.fase] : undefined;
  const info = ROADMAP[previa.id];
  const avisarme = () => {
    const s = leerIntereses();
    if (!s.includes(previa.id)) localStorage.setItem('notifIntereses', JSON.stringify([...s, previa.id]));
    setAvisado('nuevo');
  };

  return createPortal(
    <div
      id="crmModulePreview"
      className={cn(
        'crm-module-preview group/previa fixed inset-0 z-1200 flex items-center justify-center bg-black/45 dark:bg-black/60 p-4 backdrop-blur-xs transition-opacity duration-200 motion-reduce:transition-none print:hidden',
        abierta ? 'open visible opacity-100' : 'invisible opacity-0',
      )}
      role="dialog"
      aria-modal="true"
      aria-labelledby="crmPreviewName"
      onClick={(e) => e.target === e.currentTarget && salir()}
    >
      <div
        className="crm-module-preview-box relative isolate max-h-[90vh] w-110 max-w-full translate-y-2.5 scale-98 overflow-y-auto rounded-3xl border border-border bg-card text-foreground shadow-lg transition-transform duration-200 ease-suave group-[.open]/previa:translate-y-0 group-[.open]/previa:scale-100 before:pointer-events-none before:absolute before:inset-0 before:-z-1 before:rounded-[inherit] before:bg-radial-[340px_160px_at_0_0] before:from-primary/10 before:to-transparent max-md:max-h-[88vh] 2xl:w-120"
        id="crmPreviewBox"
      >
        <div className="relative border-b border-border px-6.5 pt-6 pb-4">
          <button
            type="button"
            className="crm-preview-close absolute top-3.5 right-3.5 grid size-8 cursor-pointer place-items-center rounded-lg border-0 bg-muted text-muted-foreground transition-colors hover:bg-accent hover:text-foreground pointer-coarse:size-11 [&_svg]:size-4" id="crmPreviewClose" aria-label="Cerrar" ref={cerrarRef} onClick={salir}>
            <Icono n="x" />
          </button>
          <div className="mb-3 grid size-13 place-items-center rounded-2xl bg-primary/11 text-foreground dark:bg-primary-claro/14  [&_svg]:size-6.5" id="crmPreviewIcon">
            <IconoLucide n={previa.icono} className="icon" />
          </div>
          <div
            className={cn('mb-2 inline-flex rounded-full border border-current/35 bg-current/10 px-2.25 py-0.75 text-xs font-bold', sinAcceso ? 'text-muted-foreground' : (fc?.clase ?? 'text-info-texto'))}
            id="crmPreviewPhaseTag"
          >
            {sinAcceso ? 'Sin acceso' : (fc?.label ?? 'Próximamente')}
          </div>
          <div className="text-xl font-bold text-foreground" id="crmPreviewName">{previa.nombre}</div>
          <div className="text-xs font-semibold text-muted-foreground uppercase" id="crmPreviewModule">{sinAcceso ? 'Módulo disponible' : 'En desarrollo'}</div>
        </div>
        <div className="px-6.5 pt-4 pb-6">
          <p className="m-0 text-sm leading-relaxed text-muted-foreground" id="crmPreviewDesc">
            {sinAcceso
              ? 'Tu usuario no tiene permiso para abrir este módulo. Si lo necesitas, pídelo a un administrador (Usuarios → Permisos).'
              : (info?.desc ?? 'Este módulo está en el plan de desarrollo del CRM.')}
          </p>
          <ul
            className="my-3 list-none p-0 empty:hidden [&>li]:relative [&>li]:border-b [&>li]:border-dashed [&>li]:border-border [&>li]:py-1.5 [&>li]:pl-4.5 [&>li]:text-sm [&>li]:before:absolute [&>li]:before:top-3 [&>li]:before:left-0 [&>li]:before:size-1.75 [&>li]:before:rounded-full [&>li]:before:bg-primary/55"
            id="crmPreviewFeatures"
          >
            {!sinAcceso && info?.features.map((f) => <li key={f}>{f}</li>)}
          </ul>
          <div className="mb-4 flex items-center gap-2 text-sm text-muted-foreground empty:hidden [&_svg]:size-4 [&_svg]:text-muted-foreground " id="crmPreviewEta">
            {!sinAcceso && info?.eta && (
              <>
                <Icono n="calendar-clock" /> Disponibilidad estimada: <strong>{info.eta}</strong>
              </>
            )}
          </div>
          <button
            type="button"
            className={cn(
              sinAcceso && 'hidden',
              'flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border px-3 py-2.75 text-sm font-bold transition [&_svg]:size-4',
              avisado !== 'no'
                ? 'notified cursor-default border-ok/35 bg-ok/12 text-ok'
                : 'border-transparent bg-degradado text-primary-foreground shadow-boton hover:brightness-106 animable:active:scale-98',
            )}
            id="crmPreviewNotifyBtn"
            hidden={sinAcceso}
            disabled={avisado !== 'no'}
            onClick={avisarme}
          >
            {avisado === 'nuevo' && (<><Icono n="circle-check" /> Te avisaremos cuando esté listo</>)}
            {avisado === 'ya' && (<><Icono n="circle-check" /> Ya estás en la lista</>)}
            {avisado === 'no' && (<><Icono n="bell" /> Avisarme cuando esté disponible</>)}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
