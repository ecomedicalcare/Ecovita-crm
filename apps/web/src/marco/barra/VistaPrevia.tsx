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
const FASE: Record<string, { label: string; color: string }> = {
  f1: { label: 'Fase 1', color: '#3b8bff' }, f2: { label: 'Fase 2', color: '#a855f7' },
  f3: { label: 'Fase 3', color: '#f59e0b' }, f4: { label: 'Fase 4', color: '#ef4444' },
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
      className={`crm-module-preview${abierta ? ' open' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="crmPreviewName"
      onClick={(e) => e.target === e.currentTarget && salir()}
    >
      <div className="crm-module-preview-box" id="crmPreviewBox">
        <div className="crm-preview-head">
          <button type="button" className="crm-preview-close" id="crmPreviewClose" aria-label="Cerrar" ref={cerrarRef} onClick={salir}>
            <Icono n="x" />
          </button>
          <div className="crm-preview-icon" id="crmPreviewIcon">
            <IconoLucide n={previa.icono} className="icon" />
          </div>
          <div
            className="crm-preview-phase-tag"
            id="crmPreviewPhaseTag"
            style={{ ['--k' as string]: sinAcceso ? '#64748b' : (fc?.color ?? '#0073e6') }}
          >
            {sinAcceso ? 'Sin acceso' : (fc?.label ?? 'Próximamente')}
          </div>
          <div className="crm-preview-name" id="crmPreviewName">{previa.nombre}</div>
          <div className="crm-preview-module" id="crmPreviewModule">{sinAcceso ? 'Módulo disponible' : 'En desarrollo'}</div>
        </div>
        <div className="crm-preview-body">
          <p className="crm-preview-desc" id="crmPreviewDesc">
            {sinAcceso
              ? 'Tu usuario no tiene permiso para abrir este módulo. Si lo necesitas, pídelo a un administrador (Usuarios → Permisos).'
              : (info?.desc ?? 'Este módulo está en el plan de desarrollo del CRM.')}
          </p>
          <ul className="crm-preview-features" id="crmPreviewFeatures">
            {!sinAcceso && info?.features.map((f) => <li key={f}>{f}</li>)}
          </ul>
          <div className="crm-preview-eta" id="crmPreviewEta">
            {!sinAcceso && info?.eta && (
              <>
                <Icono n="calendar-clock" /> Disponibilidad estimada: <strong>{info.eta}</strong>
              </>
            )}
          </div>
          <button
            type="button"
            className={`crm-preview-notify-btn${avisado !== 'no' ? ' notified' : ''}`}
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
