import { tasaAceptacion, type FinanzasEmpresa } from '@ecovita/shared';
import { Icono, ListaBarras, MiniMedidor, money } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { claveFinanzas, finanzas } from './api-finanzas';
import { Dato } from './Salud';
import { SECCION, SECCION_TITULO } from '../clases';

/**
 * Indicadores de dinero de la empresa (empresas-6, plan-empresas §4): lo facturado y cobrado, lo que debe por antigüedad
 * (desde el vencimiento de cada factura) y cómo le va a las cotizaciones. Va arriba de la pestaña Finanzas y en el Resumen.
 * El margen por jornada llega cuando la jornada descuente sus insumos del Inventario.
 */
export function Dinero({ d, ir }: { d: FinanzasEmpresa; ir?: () => void }) {
  const k = d.kpi, t = k.tramos, abiertas = d.cotizaciones.filter((c) => c.estado === 'abierta').length;
  const tasa = tasaAceptacion(d.cotizaciones.map((c) => c.estado));
  if (!d.facturas.length && !d.cotizaciones.length && !d.por_facturar) return null;
  return (
    <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
      <section className={SECCION}>
        <h2 className={SECCION_TITULO}><Icono n="receipt-text" /> Facturación</h2>
        <div className="grid grid-cols-2 gap-3">
          <Dato n={money(k.facturado_anio)} t="Facturado este año" />
          <Dato n={money(k.facturado_mes)} t="Facturado este mes" />
          <Dato n={money(k.cobrado_anio)} t="Cobrado este año" />
          <Dato n={k.ticket_empleado === null ? '—' : money(k.ticket_empleado)} t="Promedio por empleado" />
        </div>
      </section>
      <section className={SECCION}>
        <h2 className={SECCION_TITULO}><Icono n="hand-coins" /> Por cobrar · <span className="tabular-nums">{money(k.por_cobrar)}</span></h2>
        <ListaBarras etiqueta="Saldo por antigüedad" vacio="No debe nada: todas sus facturas están cobradas." filas={[
          { clave: 'pv', etiqueta: 'Sin vencer', n: t.por_vencer, texto: money(t.por_vencer), color: 'var(--color-info)', onClick: ir },
          { clave: 'a', etiqueta: 'Vencido 1 a 30 días', n: t.d0_30, texto: money(t.d0_30), color: 'var(--color-aviso)', onClick: ir },
          { clave: 'b', etiqueta: 'Vencido 31 a 60 días', n: t.d31_60, texto: money(t.d31_60), color: 'var(--color-aviso)', onClick: ir },
          { clave: 'c', etiqueta: 'Vencido más de 60 días', n: t.d60, texto: money(t.d60), color: 'var(--color-destructive)', onClick: ir },
        ].filter((f) => f.n > 0.004)} />
        {d.por_facturar > 0 && <p className="m-0 text-sm text-muted-foreground"><b className="text-aviso-texto tabular-nums">{d.por_facturar}</b> {d.por_facturar === 1 ? 'empleado atendido' : 'empleados atendidos'} sin facturar.</p>}
      </section>
      <section className={SECCION}>
        <h2 className={SECCION_TITULO}><Icono n="file-text" /> Cotizaciones</h2>
        <div className="grid grid-cols-2 gap-3">
          <Dato n={abiertas} t={abiertas === 1 ? 'Abierta' : 'Abiertas'} />
          <Dato n={tasa === null ? '—' : `${tasa}%`} t="Aceptadas (de las decididas)" />
        </div>
        {tasa !== null && <MiniMedidor valor={tasa} total={100} />}
      </section>
    </div>
  );
}

/** Los mismos indicadores en el Resumen de la ficha; tocar el saldo lleva a la pestaña Finanzas. */
export function DineroResumen({ id, ir }: { id: number; ir: () => void }) {
  const { datos } = useConsulta(claveFinanzas(id), () => finanzas(id));
  return datos ? <Dinero d={datos} ir={ir} /> : null;
}
