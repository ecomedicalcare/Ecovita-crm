import { BarraDia } from '@/components/ecognia/BarraDia';
import { toast } from '@/kit';
import { BarrasEstado, MapaCalor, TarjetaGrafica } from '@/kit/graficas';
import { AreaApilada } from '@/kit/graficas/AreaApilada';

/**
 * Muestra de las gráficas del kit (dash-1 · §1i): barras y mapa de calor con su vista 2D · 3D y la burbuja de estado
 * fijada en el pico. Datos ficticios. Probar: flechas, Enter, Esc, tocar, «Girar» y «Repetir el período».
 */
const DIAS = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const SEMANAS = Array.from({ length: 24 }, (_, i) => {
  const v = Math.round(14 + 8 * Math.sin(i / 2.4) + (i % 5) * 1.7);
  return {
    clave: `d${i}`, etiqueta: `${DIAS[i % 6]} ${i + 2}`, valor: i === 15 ? 38 : v, previo: Math.round(v * 0.85 + (i % 3)),
    nota: i === 15 ? 'Jornada de chequeo de una empresa (dato de ejemplo).' : undefined,
    desglose: [{ n: 'Sonografía', v: Math.round(v * 0.4) }, { n: 'Doppler', v: Math.round(v * 0.25) }, { n: 'EKG', v: Math.round(v * 0.2) }],
    personas: ['Dra. Ejemplo Uno', 'Dr. Ejemplo Dos', 'Lic. Ejemplo Tres'],
  };
});
// Área apilada (ui-5): citas por canal en seis meses, datos ficticios
const MESES = ['jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const CANALES = [
  { nombre: 'Recepción', valores: [120, 132, 118, 140, 151, 138] },
  { nombre: 'Teléfono', valores: [64, 70, 66, 72, 69, 75] },
  { nombre: 'Reserva en línea', valores: [18, 25, 34, 41, 52, 60] },
];
const enCitas = (v: number) => `${v} citas`;
const HORAS = Array.from({ length: 11 }, (_, i) => 7 + i);
const CALOR = DIAS.map((_, d) => HORAS.map((h) => Math.max(0, Math.round(Math.exp(-((h - 10) ** 2) / 5) * 10 * (1 - d * 0.1) + ((d + h) % 3) - 1))));

export function MuestraGraficas() {
  return (
    <div className="ck-apilado">
      <p className="ck-sub">Regla de Carlos (28-nov-2026): toda gráfica de barras o de calor lleva 2D · 3D y la burbuja de estado.
        Líneas, donas y áreas siguen en 2D con <code>Grafica</code> y <code>AreaApilada</code>.</p>
      <TarjetaGrafica clave="kit:barras" icono="chart-column" titulo="BarrasEstado" sub="Citas por día · la barra clara es el período anterior">
        {(vista, giro) => (
          <BarrasEstado datos={SEMANAS} vista={vista} giro={giro} meta={24} etiqueta="Citas por día (ejemplo)" etiquetaPico="Día pico"
            formato={(v) => `${v} citas`} accion={(p) => ({ texto: 'Ver detalle', onClick: () => toast('info', `Abriría ${p.etiqueta}`) })} />
        )}
      </TarjetaGrafica>
      <TarjetaGrafica clave="kit:calor" icono="flame" titulo="MapaCalor" sub="Citas por día y hora">
        {(vista, giro) => (
          <MapaCalor vista={vista} giro={giro} etiqueta="Citas por día y hora (ejemplo)" etiquetaPico="Hora pico" formato={(v) => `${v} citas`}
            filas={DIAS.map((d) => d[0]!.toUpperCase() + d.slice(1))} columnas={HORAS.map((h) => `${h % 12 || 12} ${h < 12 ? 'a. m.' : 'p. m.'}`)}
            ejeColumnas={HORAS.map((h) => `${h % 12 || 12}${h < 12 ? 'a' : 'p'}`)} valores={CALOR} />
        )}
      </TarjetaGrafica>
      <TarjetaGrafica clave="kit:area" icono="chart-line" titulo="AreaApilada" sub="Citas por canal · cada parte sobre la anterior; el globo da el total" sinVista>
        {() => <AreaApilada etiquetas={MESES} series={CANALES} etiqueta="Citas por canal, julio a diciembre (ejemplo)" formato={enCitas} />}
      </TarjetaGrafica>
      <TarjetaGrafica clave="kit:dia" icono="users" titulo="BarraDia" sub="Citas de hoy, cada una en su paso (En vivo y Panel TV)" sinVista>
        {() => <BarraDia pasos={{ completada: 9, en_atencion: 2, en_sala: 3, por_llegar: 6, no_show: 1 }} />}
      </TarjetaGrafica>
    </div>
  );
}
