import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Boton, Icono, PestanasGoo, Vacio } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { cn } from '@/lib/utils';
import { claveYo, salir, yo } from './api';
import { DocumentosPortal } from './Documentos';
import { EmpleadosPortal } from './Empleados';
import { HojaPortal, VIDRIO_PORTAL } from './Hoja';
import { NominaPortal } from './Nomina';

const PESTANAS = [
  { valor: 'empleados', etiqueta: 'Empleados', icono: 'hard-hat' },
  { valor: 'documentos', etiqueta: 'Cotizaciones y facturas', icono: 'receipt-text' },
  { valor: 'nomina', etiqueta: 'Nómina', icono: 'file-spreadsheet' },
];

/**
 * Portal de la empresa (empresas-7, plan-empresas §10): RR. HH. ve su nómina con el estado de cada empleado y sus
 * certificados, las cotizaciones (y las acepta), las facturas y el saldo, y envía la nómina actualizada. Sin la sesión
 * del CRM: si la del portal terminó, vuelve a «Entrar».
 */
export default function PaginaPortal() {
  const nav = useNavigate(), [sp] = useSearchParams();
  const { datos: q, error } = useConsulta(claveYo, yo);
  const [tab, setTab] = useState(sp.get('tab') ?? 'empleados');
  const vencida = q === null;
  useEffect(() => { if (vencida) nav('/portal-empresa/entrar', { replace: true }); }, [vencida, nav]);
  const fuera = async () => { await salir().catch(() => undefined); nav('/portal-empresa/entrar', { replace: true }); };
  const activa = PESTANAS.some((p) => p.valor === tab) ? tab : 'empleados';
  return (
    <HojaPortal titulo={q ? `Portal · ${q.empresa.nombre}` : 'Portal de empresas'} ancha>
      {error ? <Vacio error icono="circle-x" titulo="No se pudo abrir el portal" detalle={String(error)} />
        : !q ? <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>
        : <>
          <header className={cn(VIDRIO_PORTAL, 'flex flex-wrap items-center gap-3 px-4 py-3 sm:px-5')}>
            <span className="grid size-11 flex-none place-items-center rounded-2xl bg-marca/12 text-marca"><Icono n="building-2" /></span>
            <div className="grid min-w-0 flex-1 basis-48 gap-0.5">
              <h1 className="m-0 text-lg leading-tight font-bold tracking-tight wrap-anywhere">{q.empresa.nombre}</h1>
              <p className="m-0 text-xs text-muted-foreground wrap-anywhere">Portal de empresas de {q.clinica.nombre} · {q.usuario.nombre}</p>
            </div>
            <Boton icono="log-out" onClick={() => void fuera()}>Salir</Boton>
          </header>
          <PestanasGoo pestanas={PESTANAS} activa={activa} onCambiar={setTab} url="tab" etiqueta="Secciones del portal"
            paneles={{
              empleados: <section role="tabpanel" aria-label="Empleados"><EmpleadosPortal /></section>,
              documentos: <section role="tabpanel" aria-label="Cotizaciones y facturas"><DocumentosPortal /></section>,
              nomina: <section role="tabpanel" aria-label="Nómina"><NominaPortal empresa={q.empresa.nombre} /></section>,
            }} />
          <p className="m-0 text-center text-xs text-muted-foreground">
            Por privacidad, el portal muestra solo la aptitud y las restricciones de cada empleado, nunca su información clínica.
            {(q.clinica.telefono || q.clinica.correo) && ` Dudas: ${[q.clinica.telefono, q.clinica.correo].filter(Boolean).join(' · ')}.`}
          </p>
        </>}
    </HojaPortal>
  );
}
