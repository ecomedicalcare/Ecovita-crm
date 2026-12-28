import { cn } from '@/lib/utils';
import { useEffect, useState } from 'react';
import { Boton, Icono, IconoLucide, Modal } from '@/kit';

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

/** En el Modal del kit (CMP-006, 28-dic-2026): foco atrapado, Esc, hoja en el celular y foco devuelto al cerrar. */
export function VistaPrevia({ previa, cerrar }: { previa: Previa | null; cerrar: () => void }) {
  const [avisado, setAvisado] = useState<'no' | 'ya' | 'nuevo'>('no');
  // La última vista se queda mientras el Modal hace su animación de salida
  const [ultima, setUltima] = useState<Previa | null>(previa);
  useEffect(() => {
    if (!previa) return;
    setUltima(previa);
    setAvisado(leerIntereses().includes(previa.id) ? 'ya' : 'no');
  }, [previa]);

  const p = previa ?? ultima;
  if (!p) return null;
  const sinAcceso = p.fase === null;
  const fc = p.fase ? FASE[p.fase] : undefined;
  const info = ROADMAP[p.id];
  const avisarme = () => {
    const s = leerIntereses();
    if (!s.includes(p.id)) localStorage.setItem('notifIntereses', JSON.stringify([...s, p.id]));
    setAvisado('nuevo');
  };

  return (
    <Modal abierto={!!previa} onCerrar={cerrar} sinAvisoCambios tamano="sm" titulo={p.nombre}
      subtitulo={sinAcceso ? 'Módulo disponible' : 'En desarrollo'}
      pie={sinAcceso ? undefined : (
        <Boton variante={avisado === 'no' ? 'primary' : 'ok'} className="w-full" icono={avisado === 'no' ? 'bell' : 'circle-check'}
          disabled={avisado !== 'no'} onClick={avisarme}>
          {avisado === 'nuevo' ? 'Te avisaremos cuando esté listo' : avisado === 'ya' ? 'Ya estás en la lista' : 'Avisarme cuando esté disponible'}
        </Boton>
      )}>
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-3">
          <span className="grid size-12 place-items-center rounded-2xl bg-primary/11 text-foreground dark:bg-primary-claro/14 [&_svg]:size-6" aria-hidden="true">
            <IconoLucide n={p.icono} className="icon" />
          </span>
          <span className={cn('inline-flex rounded-full border border-current/35 bg-current/10 px-2 py-0.5 text-xs font-bold', sinAcceso ? 'text-muted-foreground' : (fc?.clase ?? 'text-info-texto'))}>
            {sinAcceso ? 'Sin acceso' : (fc?.label ?? 'Próximamente')}
          </span>
        </div>
        <p className="m-0 text-sm leading-relaxed text-muted-foreground">
          {sinAcceso
            ? 'Tu usuario no tiene permiso para abrir este módulo. Si lo necesitas, pídelo a un administrador (Usuarios → Permisos).'
            : (info?.desc ?? 'Este módulo está en el plan de desarrollo.')}
        </p>
        {!sinAcceso && !!info?.features.length && (
          <ul className="m-0 flex list-none flex-col gap-2 p-0 text-sm">
            {info.features.map((f) => (
              <li key={f} className="flex items-start gap-2"><Icono n="check" className="mt-0.5 size-4 shrink-0 text-muted-foreground" />{f}</li>
            ))}
          </ul>
        )}
        {!sinAcceso && info?.eta && (
          <p className="m-0 flex items-center gap-2 text-sm text-muted-foreground [&_svg]:size-4">
            <Icono n="calendar-clock" /> Disponibilidad estimada: <strong className="text-foreground">{info.eta}</strong>
          </p>
        )}
      </div>
    </Modal>
  );
}
