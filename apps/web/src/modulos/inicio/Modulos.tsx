import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { DatosDash, KpiModulo, ModuloDash } from '@ecovita/shared';
import { Boton, BotonIcono, Icono, Modal, moneyCorto, nf, Tarjeta, Apilado } from '@/kit';
import { BarrasEstado, BarrasSeries, TarjetaGrafica } from '@/kit/graficas';
import { etq } from './Graficas';
import { FalloBloque } from './Estados';
import { oculto } from './usePanel';
import { BAJA, MINI, MOD, MOD_CAB, MOD_KPIS, MOD_RESTO, MOD_V, SEC_T, SUBE } from './clases';

/**
 * «Tus módulos»: cuadrícula (fila deslizable en el celular), primero los fijados. Cada
 * tarjeta lleva su KPI principal, la mini tendencia del período y un enlace directo al módulo; tocarla abre el detalle
 * con todos sus KPIs, la tendencia (2D · 3D) y su distribución. Explorar está en Explorar.tsx.
 */
const fmt = (k: KpiModulo, privado: boolean) => k.v === null ? '—' : k.fmt === 'money' ? oculto(privado, moneyCorto(k.v)) : k.fmt === 'pct' ? `${nf(k.v, 1)} %` : nf(k.v, k.fmt === 'dec' && !Number.isInteger(k.v) ? 1 : 0);

/** Mini tendencia de la tarjeta (sin ejes: solo la forma del período). */
function Chispa({ serie }: { serie: number[] }) {
  const max = Math.max(1, ...serie), n = Math.max(1, serie.length - 1);
  const pts = serie.map((v, i) => `${((i / n) * 100).toFixed(1)},${(28 - (v / max) * 26).toFixed(1)}`).join(' ');
  return <svg className="chispa-modulo" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true"><polyline points={pts} /></svg>;
}

export function TusModulos({ d, privado }: { d: DatosDash; privado: boolean }) {
  const [abierto, setAbierto] = useState<ModuloDash | null>(null);
  const ir = useNavigate();
  const m = d.modulos;
  if (!m) return null;
  if (!m.ok) return <FalloBloque titulo="Tus módulos" error={m.error} />;
  return (
    <section aria-label="Tus módulos">
      <h2 className={SEC_T}><Icono n="layout-grid" />Tus módulos</h2>
      <div className="grid fila-modulos gap-4 py-1 -my-1">
        {m.d.filter((x) => x.kpis.length && !d.mi_panel.ocultas.includes(x.id))
          .sort((a, b) => Number(d.mi_panel.fijados.includes(b.id)) - Number(d.mi_panel.fijados.includes(a.id))).map((x) => {
          const [k0, ...resto] = x.kpis;
          return (
            <div key={x.id} className="relative grid min-w-0 snap-start">
              <Tarjeta libre como="button" clase={MOD} type="button" onClick={() => setAbierto(x)}>
                <span className={MOD_CAB}><Icono n={x.icono} /><b>{x.titulo}</b></span>
                {k0 && <span className={MOD_V}><b>{fmt(k0, privado)}</b><small>{k0.label}</small></span>}
                {x.serie && x.serie.some((v) => v > 0) && <Chispa serie={x.serie} />}
                <span className={MOD_RESTO}>{resto.slice(0, 3).map((k) => <span key={k.id}>{k.label}<b>{fmt(k, privado)}</b></span>)}</span>
              </Tarjeta>
              <BotonIcono icono="arrow-up-right" etiqueta={`Abrir ${x.titulo}`} className="absolute top-4 right-4 pointer-coarse:top-2 pointer-coarse:right-2" onClick={() => ir(x.url)} />
            </div>
          );
        })}
      </div>
      <Modal abierto={!!abierto} onCerrar={() => setAbierto(null)} titulo={abierto?.titulo ?? ''} icono={abierto?.icono} tamano="lg"
        pie={abierto && <Boton variante="primary" icono="arrow-right" onClick={() => ir(abierto.url)}>Abrir {abierto.titulo}</Boton>}>
        {abierto && <Detalle m={abierto} d={d} privado={privado} />}
      </Modal>
    </section>
  );
}

function Detalle({ m, d, privado }: { m: ModuloDash; d: DatosDash; privado: boolean }) {
  const dists = ([[m.dist_t, m.dist], [m.dist2_t, m.dist2]] as const).filter((x): x is readonly [string | undefined, { k: string; n: number }[]] => !!x[1]?.length);
  return (
    <Apilado>
      <ul className={MOD_KPIS}>
        {m.kpis.map((k) => (
          <li key={k.id}><Icono n={k.icono} /><span>{k.label}</span><b>{fmt(k, privado)}</b>
            {k.delta !== null && <small className={k.delta >= 0 ? SUBE : BAJA}>{k.delta >= 0 ? '+' : ''}{nf(k.delta, 1)} %</small>}</li>
        ))}
      </ul>
      {/* Evolución en el tiempo: línea, como pide la tabla de gráficas del plan (GRA-005, Carlos aprobó, 24-dic-2026) */}
      {m.serie && m.serie.some((v) => v > 0) && (
        <Tarjeta libre como="article" clase={MINI}>
          <h3><Icono n="activity" />Tendencia · {d.rango.etiqueta}</h3>
          <BarrasEstado vista="2d" linea etiqueta={`Tendencia de ${m.titulo}`} datos={d.keys.map((k, i) => ({ clave: k, etiqueta: etq(k, d.rango.agrupar), valor: m.serie![i] ?? 0 }))}
            {...(privado && m.kpis[0]?.fmt === 'money' ? { formato: () => 'RD$ ••••' } : {})} />
        </Tarjeta>
      )}
      {dists.map(([t, filas], i) => (
        <TarjetaGrafica key={i} clave={`dash:mod:${m.id}:d${i}`} icono="chart-bar" titulo={t ?? 'Distribución'} sub={i ? 'Todos los registros' : d.rango.etiqueta}>
          {(vista, giro) => <BarrasSeries horizontal vista={vista} giro={giro} etiqueta={`${m.titulo}: ${t ?? 'distribución'}`}
            etiquetas={filas.map((f) => f.k.charAt(0).toUpperCase() + f.k.slice(1).replace(/_/g, ' '))} series={[{ nombre: 'Cantidad', valores: filas.map((f) => f.n) }]} etiquetaPico="El mayor" />}
        </TarjetaGrafica>
      ))}
    </Apilado>
  );
}
