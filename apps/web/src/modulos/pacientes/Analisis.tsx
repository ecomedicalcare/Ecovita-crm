import { memo, useCallback } from 'react';
import type { StatsPacientes } from '@ecovita/shared';
import { Alternar, Vacio, usePaleta } from '@/kit';
import { BarrasSeries, TarjetaGrafica } from '@/kit/graficas';
import { Grafica, type Cfg } from '@/kit/graficas/Grafica';

/**
 * Gráficas del panel «Resumen» (receta común, Carlos 9-dic-2026): altas por periodo (el periodo va en su cabecera) y
 * edad por sexo, a lo ancho y con 2D · 3D; y la cobertura de seguro, en media fila, con el % que tiene seguro al centro.
 * Los colores salen de la paleta de Personalizar (M2, 25-dic-2026); rosa y azul, los de sexo de todo el módulo.
 */
const suma = (a: number[]) => a.reduce((x, y) => x + y, 0);
const SIN_SEGURO = 'Sin seguro registrado';
const PERIODOS: [string, string][] = [['12s', '12 semanas'], ['6m', '6 meses'], ['12m', '12 meses']];
const Nada = () => <Vacio icono="chart-no-axes-combined" titulo="Aún no hay datos para mostrar" />;

function Cobertura({ seguros }: { seguros: StatsPacientes['seguros'] }) {
  const { series } = usePaleta();
  const total = suma(seguros.map((x) => x.c)), con = suma(seguros.filter((x) => x.nombre !== SIN_SEGURO).map((x) => x.c));
  const cfg = useCallback((): Cfg => ({
    type: 'doughnut',
    // El último color de la paleta es gris: queda para quien no tiene seguro
    data: { labels: seguros.map((x) => x.nombre), datasets: [{ data: seguros.map((x) => x.c), borderWidth: 0,
      backgroundColor: seguros.map((x, i) => (x.nombre === SIN_SEGURO ? series.at(-1)! : series[i % (series.length - 1)]!)) }] },
    options: { cutout: '68%', plugins: { legend: { position: 'bottom', labels: { usePointStyle: true, boxWidth: 8 } },
      tooltip: { callbacks: { label: (c: { label: string; parsed: number }) => ` ${c.label}: ${c.parsed} (${total ? Math.round((c.parsed / total) * 100) : 0} %)` } } } },
  }), [seguros, series, total]);
  if (!total) return <Nada />;
  return (
    <>
      <p className="m-0 text-sm text-muted-foreground"><b className="text-2xl font-extrabold text-foreground tabular-nums">{Math.round((con / total) * 100)} %</b> con seguro</p>
      <Grafica cfg={cfg} alto={210} etiqueta={`Pacientes por seguro médico: ${seguros.map((x) => `${x.nombre} ${x.c}`).join(', ')}`} />
    </>
  );
}

/** memo: las gráficas solo se rehacen cuando cambian los datos (no al escribir en el buscador). */
export const Analisis = memo(function Analisis({ s, periodo, ponerPeriodo }: { s: StatsPacientes | undefined; periodo: string; ponerPeriodo: (p: string) => void }) {
  if (!s) return null;
  const { serie, edadSexo: e } = s;
  return (
    <>
      <TarjetaGrafica clave="pacientes:altas" ancha className="order-1" icono="chart-column" titulo="Altas de pacientes" sub="Pacientes nuevos en cada periodo"
        acciones={<Alternar etiqueta="Periodo de la gráfica de altas" valor={periodo} onCambiar={ponerPeriodo} opciones={PERIODOS.map(([valor, etiqueta]) => ({ valor, etiqueta }))} />}>
        {(vista, giro) => suma(serie.altas) === 0 ? <Nada />
          : <BarrasSeries vista={vista} giro={giro} etiqueta="Altas de pacientes por periodo" etiquetas={serie.labels} series={[{ nombre: 'Pacientes nuevos', valores: serie.altas }]} />}
      </TarjetaGrafica>
      <TarjetaGrafica clave="pacientes:edad" ancha className="order-6" icono="users-round" titulo="Edad y sexo" sub="Cuántos pacientes hay en cada grupo de edad">
        {(vista, giro) => suma([...e.M, ...e.F, ...e.Otro]) === 0 ? <Nada />
          : <BarrasSeries vista={vista} giro={giro} apilado horizontal etiqueta="Pacientes por edad y sexo" etiquetas={e.labels} etiquetaPico="Mayor grupo" series={[
            { nombre: 'Femenino', valores: e.F, color: 'var(--sexo-f)' }, { nombre: 'Masculino', valores: e.M, color: 'var(--sexo-m)' },
            { nombre: 'Otro', valores: e.Otro, color: 'var(--graf-serie-7)' },
          ]} />}
      </TarjetaGrafica>
      <TarjetaGrafica clave="pacientes:seguro" sinVista className="order-4" icono="shield-check" titulo="Cobertura de seguro" sub="Aseguradoras con más pacientes">
        {() => <Cobertura seguros={s.seguros} />}
      </TarjetaGrafica>
    </>
  );
});
