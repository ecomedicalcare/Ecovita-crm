import { horaCorta, nf, usePaleta } from '@/kit';
import { AreaApilada } from '@/kit/graficas/AreaApilada';
import { MapaCalor, TarjetaGrafica } from '@/kit/graficas';
import type { Cierre } from '../api';
import { dinero } from '../util';

/**
 * Gráficas del cierre de caja (GRA-003, Carlos 24-dic-2026: «Aplicar todo lo propuesto»): lo cobrado por método en el
 * tiempo (área apilada) y qué días y horas entra el dinero (mapa de calor con 2D · 3D y burbuja). Salen de los mismos
 * cobros del cierre (los marcados), así que siguen a «Elegir cobros» y a los filtros sin pedir nada nuevo a la API. Sin
 * montos (formato sin cifras), cuentan cobros. Archivo aparte para que Chart.js baje solo al abrir el cierre.
 */
const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

export default function GraficasCierre({ d, montos }: { d: Cierre; montos: boolean }) {
  const { series: colores } = usePaleta();
  const cobros = d.cobros.filter((c) => c.entra);
  const valor = (m: number) => (montos ? m : 1);
  const fmt = (v: number) => (montos ? dinero(v) : `${nf(v)} ${v === 1 ? 'cobro' : 'cobros'}`);

  // Área: una serie por método, en los mismos días (o meses) que la serie del cierre
  const llaves = d.serie.map((s) => s.k), pos = new Map(llaves.map((k, i) => [k, i]));
  const metodos = [...new Set(cobros.map((c) => c.metodo))];
  const series = metodos.map((nombre, i) => {
    const valores = llaves.map(() => 0);
    for (const c of cobros) if (c.metodo === nombre) { const j = pos.get(c.f.slice(0, d.porMes ? 7 : 10)); if (j !== undefined) valores[j]! += valor(c.monto); }
    return { nombre, valores, color: colores[i % colores.length] };
  });
  const etiquetas = llaves.map((k) => {
    const f = new Date(`${k.length === 7 ? `${k}-01` : k}T00:00:00Z`);
    return d.porMes ? `${MES[f.getUTCMonth()]} ${f.getUTCFullYear()}` : `${f.getUTCDate()} ${MES[f.getUTCMonth()]}`;
  });

  // Calor: día de la semana (lunes primero) × hora del cobro; al menos de 8 a. m. a 5 p. m.
  const m = DIAS.map(() => Array<number>(24).fill(0));
  for (const c of cobros) {
    const dia = (new Date(`${c.f.slice(0, 10)}T12:00:00Z`).getUTCDay() + 6) % 7, h = Number(c.f.slice(11, 13));
    if (h >= 0 && h < 24) m[dia]![h]! += valor(c.monto);
  }
  const horasCon = m.flatMap((f) => f.map((v, h) => (v ? h : -1))).filter((h) => h >= 0);
  const h0 = Math.min(8, ...horasCon), h1 = Math.max(17, ...horasCon);
  const horas = Array.from({ length: h1 - h0 + 1 }, (_, i) => h0 + i);

  return (
    <>
      {d.serie.length > 1 && metodos.length > 0 && (
        <TarjetaGrafica clave="agenda:cierre:area" sinVista titulo="Cobrado por método" icono="chart-area" sub={d.porMes ? 'Mes a mes' : 'Día a día'}>
          {() => <AreaApilada etiquetas={etiquetas} series={series} etiqueta="Cobrado por método de pago" formato={fmt} className="h-56" />}
        </TarjetaGrafica>
      )}
      {d.p !== 'dia' && cobros.length > 0 && (
        <TarjetaGrafica clave="agenda:cierre:calor" titulo="Cuándo se cobra" icono="flame" sub="Día de la semana y hora">
          {(vista, giro) => (
            <MapaCalor vista={vista} giro={giro} etiqueta="Cobrado por día de la semana y hora" etiquetaPico="Hora pico" formato={fmt}
              filas={DIAS} columnas={horas.map(horaCorta)} ejeColumnas={horas.map(horaCorta)} valores={m.map((f) => horas.map((h) => f[h] ?? 0))} />
          )}
        </TarjetaGrafica>
      )}
    </>
  );
}
