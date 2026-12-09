import type { FiltrosEmpleados, KpiEmpleados } from '@ecovita/shared';
import { Icono, ListaBarras, MiniMedidor } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { claveEmpleados, listarEmpleados } from './api-empleados';
import { SECCION, SECCION_TITULO } from '../clases';

const INICIAL: FiltrosEmpleados = { q: '', estado: '', area: '', cargo: '', riesgo: '', bajas: '', p: 1 };

/** Un dato con su rótulo (tarjetas de atención y de dinero). */
export function Dato({ n, t, tono }: { n: number | string; t: string; tono?: string }) {
  return <div className="flex min-w-0 flex-col gap-0.5"><b className={`text-xl leading-tight font-extrabold tabular-nums ${tono ?? ''}`}>{n}</b>
    <span className="text-xs text-muted-foreground">{t}</span></div>;
}

/**
 * Indicadores de atención y salud de la empresa (empresas-3, plan-empresas §4) en la pestaña Resumen: quién está
 * atendido, cobertura, aptitud del grupo y vigencias que vencen. Solo conteos: nada clínico de cada persona.
 */
export function Salud({ id, ir }: { id: number; ir: () => void }) {
  const { datos } = useConsulta(claveEmpleados(id, INICIAL), () => listarEmpleados(id, INICIAL));
  const k: KpiEmpleados | undefined = datos?.kpi;
  if (!k) return <div className="eco-esqueleto" aria-busy="true"><i /><i /></div>;
  if (!k.registrados) return null;
  return (
    <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
      <section className={SECCION}>
        <h2 className={SECCION_TITULO}><Icono n="users-round" /> Atención</h2>
        <div className="grid grid-cols-2 gap-3">
          <Dato n={k.registrados} t="Empleados activos" />
          <Dato n={k.atendidos_12m} t="Atendidos en 12 meses" />
          <Dato n={k.sin_atender} t="Sin evaluación vigente" tono={k.sin_atender ? 'text-aviso-texto' : undefined} />
          <Dato n={k.cobertura === null ? '—' : `${k.cobertura}%`} t="Al día (con evaluación vigente)" />
        </div>
        {k.cobertura !== null && <MiniMedidor valor={k.cobertura} total={100} />}
      </section>
      <section className={SECCION}>
        <h2 className={SECCION_TITULO}><Icono n="shield-check" /> Aptitud del grupo</h2>
        <ListaBarras etiqueta="Aptitud vigente" vacio="Nadie tiene evaluación vigente todavía." filas={[
          { clave: 'apto', etiqueta: 'Aptos', n: k.aptos, color: 'var(--color-ok)' },
          { clave: 'r', etiqueta: 'Con restricciones', n: k.restricciones, color: 'var(--color-aviso)' },
          { clave: 'p', etiqueta: 'Pendientes', n: k.pendientes, color: 'var(--color-info)' },
          { clave: 'no', etiqueta: 'No aptos', n: k.no_aptos, color: 'var(--color-destructive)' },
        ].filter((f) => f.n)} />
      </section>
      <section className={SECCION}>
        <h2 className={SECCION_TITULO}><Icono n="calendar-clock" /> Vigencias</h2>
        <ListaBarras etiqueta="Vigencias" vacio="Ninguna vencida ni por vencer en 60 días." filas={[
          { clave: 'v', etiqueta: 'Vencidas', n: k.vencidos, color: 'var(--color-destructive)', onClick: ir },
          { clave: '30', etiqueta: 'Vencen en 30 días', n: k.por_vencer_30, color: 'var(--color-aviso)', onClick: ir },
          { clave: '60', etiqueta: 'Vencen en 60 días', n: k.por_vencer_60, color: 'var(--color-info)', onClick: ir },
        ].filter((f) => f.n)} />
      </section>
    </div>
  );
}
