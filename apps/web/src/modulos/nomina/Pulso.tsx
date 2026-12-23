import { memo, useCallback } from 'react';
import { NOMBRE_CATEGORIA, TIPOS_EMPLEADO, nombreDe, nombreQuincena, type FiltrosEmpleadosNom, type ResumenNomina, type ResumenNovedades } from '@ecovita/shared';
import { Boton, ListaBarras, money, moneyCorto, nf, usePaleta, type Cifra } from '@/kit';
import { Aviso } from '@/components/ecognia/Bloques';
import { Insignia } from '@/components/ecognia/Insignias';
import { GraficaBarras } from '@/kit/graficas';
import { dia } from './textos';

/**
 * Cifras y panel «Resumen» de Nómina (plantilla de página, plan-nomina §0.4). Arriba, las tarjetas: empleados activos
 * (filtra la lista), costo mensual en salarios y empleados sin salario. El tamaño de la empresa no es una cifra: va como
 * aviso con su acción cuando falta confirmarlo (M1, Carlos 23-dic-2026; `AvisoCategoria`). En el panel, a lo ancho,
 * el costo por departamento (2D·3D); de dos en dos, empleados por tipo y lo que vence en la habilitación del personal.
 */
type Filtrar = (c: Partial<FiltrosEmpleadosNom>) => void;

export function cifrasNomina(r: ResumenNomina | undefined, filtrar: Filtrar): Cifra[] {
  const neto = r ? r.altasMes - r.bajasMes : 0;
  return [
    { icono: 'users-round', etiqueta: 'Empleados activos', valor: r ? nf(r.activos) : '…', onClick: () => filtrar({ estado: 'activo' }),
      cambio: r && (r.altasMes || r.bajasMes) ? { texto: `${neto >= 0 ? '+' : ''}${nf(neto)} este mes`, tono: neto > 0 ? 'sube' : neto < 0 ? 'baja' : 'neutro' } : undefined,
      grafico: r ? { tipo: 'barras', v: r.porDepartamento.map((d) => d.empleados) } : undefined },
    { icono: 'banknote', etiqueta: 'Salarios del mes', valor: r ? moneyCorto(r.costoMensual) : '…',
      nota: 'Salario bruto vigente; el neto, los aportes y el ISR salen en Quincenas' },
    { icono: 'circle-alert', etiqueta: 'Sin salario registrado', valor: r ? nf(r.sinSalario) : '…',
      cambio: r?.sinSalario ? { texto: 'Por completar', tono: 'aviso' } : undefined,
      grafico: r ? { tipo: 'medidor', valor: r.activos - r.sinSalario, total: Math.max(1, r.activos) } : undefined },
  ];
}

/** Cifras de Novedades y Préstamos (nom-2, §3.4): por aprobar, préstamos activos, saldo prestado y cuotas de la quincena. */
export function cifrasNovedades(r: ResumenNovedades | undefined, ir: (p: 'novedades' | 'prestamos') => void): Cifra[] {
  return [
    { icono: 'clipboard-check', etiqueta: 'Por aprobar', valor: r ? nf(r.por_aprobar) : '…', onClick: () => ir('novedades'),
      cambio: r?.por_aprobar ? { texto: 'Novedades y préstamos', tono: 'aviso' } : undefined },
    { icono: 'hand-coins', etiqueta: 'Préstamos activos', valor: r ? nf(r.prestamos_activos) : '…', onClick: () => ir('prestamos') },
    { icono: 'wallet', etiqueta: 'Saldo prestado', valor: r ? moneyCorto(r.saldo_prestado) : '…', nota: 'Cuentas por cobrar a empleados' },
    { icono: 'calendar-clock', etiqueta: 'Cuotas de esta quincena', valor: r ? moneyCorto(r.cuotas_quincena) : '…', nota: r ? nombreQuincena(r.quincena) : undefined },
  ];
}

/** Aviso del tamaño de la empresa (categoría del Código de Trabajo): solo cuando falta confirmarla o va a cambiar. */
export function AvisoCategoria({ r, irParametros }: { r: ResumenNomina | undefined; irParametros: () => void }) {
  if (!r || (r.categoria.vigente && !r.categoria.cambia)) return null;
  return (
    <Aviso tono="aviso" icono="building-2" titulo={r.categoria.vigente ? `Tamaño de la empresa: ${NOMBRE_CATEGORIA[r.categoria.vigente]}, por confirmar` : 'Falta confirmar el tamaño de la empresa'}
      accion={<Boton tamano="sm" variante="soft" onClick={irParametros}>Confirmar</Boton>}>
      Define las reglas de ley con que se calcula el pago.
    </Aviso>
  );
}

const CostoDepartamento = memo(function CostoDepartamento({ d, color }: { d: ResumenNomina['porDepartamento']; color: string }) {
  const cfg = useCallback(() => ({ type: 'bar', data: { labels: d.map((x) => x.nombre),
    datasets: [{ label: 'Salarios del mes', data: d.map((x) => x.costo), backgroundColor: color }] } }), [d, color]);
  return <GraficaBarras cfg={cfg} clave="nomina:departamentos" etiqueta="Salarios del mes por departamento" etiquetaPico="Departamento con más costo" />;
});

export function Pulso({ r, filtrar }: { r: ResumenNomina | undefined; filtrar: Filtrar }) {
  const pal = usePaleta();
  const hoy = new Date().toLocaleDateString('en-CA');
  if (!r) return <div className="ck-card ck-pulse" aria-busy="true"><div className="eco-esqueleto"><i /><i /><i /></div></div>;
  return (
    <div className="ck-card ck-pulse">
      <div className="ck-pulse__cell ck-resumen__ancha">
        <span className="ck-lbl">Salarios del mes por departamento · {money(r.costoMensual)}</span>
        <div className={`ck-chartbox${r.porDepartamento.length ? '' : ' is-empty'}`}><CostoDepartamento d={r.porDepartamento} color={pal.series[0]!} />
          <div className="ck-chartbox__empty">Aún no hay empleados activos con salario</div></div>
      </div>
      <div className="ck-pulse__cell">
        <span className="ck-lbl">Empleados por tipo</span>
        <ListaBarras etiqueta="Empleados activos por tipo" vacio="Aún no hay empleados activos."
          filas={r.porTipo.map((t) => ({ clave: t.tipo, n: t.empleados, texto: nf(t.empleados), etiqueta: nombreDe(TIPOS_EMPLEADO, t.tipo),
            onClick: () => filtrar({ tipo: t.tipo, estado: 'activo' }) }))} />
      </div>
      <div className="ck-pulse__cell">
        <span className="ck-lbl">Habilitación que vence en 60 días</span>
        {r.vencimientos.length ? (
          <ul className="m-0 flex list-none flex-col gap-2 p-0 text-sm">
            {r.vencimientos.map((v) => (
              <li key={`${v.empleado}·${v.descripcion}·${v.vence}`} className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-4">
                <span className="min-w-0"><b>{v.empleado}</b> · {v.descripcion}</span>
                <Insignia tono={v.vence < hoy ? 'peligro' : 'aviso'} className="tabular-nums">{dia(v.vence)}</Insignia>
              </li>))}
          </ul>
        ) : r.vencenOcultos ? <p className="m-0 text-sm text-muted-foreground">{nf(r.vencenOcultos)} habilitación(es) vencen o ya vencieron. Los nombres los ve quien calcula o aprueba la nómina.</p>
        : <p className="m-0 text-sm text-muted-foreground">Nada vence en los próximos 60 días: exequátur, colegiaturas y certificaciones al día.</p>}
      </div>
    </div>
  );
}
