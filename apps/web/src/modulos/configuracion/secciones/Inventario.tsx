import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Icono, Rotulo, nf } from '@/kit';
import { Tarjeta } from '../empresa/piezas';
import { MarcoSeccion, useSeccion, type Seccion } from './useSeccion';
import './pacs.css';
import { AYUDA, CELDA, CELDA_PRINCIPAL, LOGO_CELDA, VISTAZO } from '../clases';

/**
 * Servicios y operación › Inventario = pestaña «inventario» del CRM (RONDA 12): alertas de existencia (vencimientos y
 * «Por reponer»), áreas del centro y unidades de medida. Son las claves inv_* que lee el Inventario de Ecognia; aquí
 * además se ve, en vivo, cuántos artículos caen en cada alerta con lo que se está escribiendo.
 */
function Lista({ s, k, id, icono, tinte, titulo, desc, hint }: { s: Seccion; k: string; id: string; icono: string; tinte: 'indigo' | 'amber'; titulo: string; desc: string; hint: string }) {
  const l = s.b<string[]>(k) ?? [], [txt, setTxt] = useState(l.join('\n')), partir = (t: string) => t.split('\n').map((x) => x.trim()).filter(Boolean);
  // Descartar o guardar cambian la lista desde fuera: el texto se vuelve a armar
  useEffect(() => { if (JSON.stringify(partir(txt)) !== JSON.stringify(l)) setTxt(l.join('\n')); }, [JSON.stringify(l)]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Tarjeta id={id} icono={icono} tinte={tinte} titulo={titulo} desc={desc}>
      <textarea className="ck-textarea" rows={9} maxLength={3000} value={txt} aria-label={`${titulo}, una por línea`}
        onChange={(e) => { setTxt(e.target.value); s.poner(k, partir(e.target.value)); }} />
      <div className="cfg-inv-fichas" aria-hidden="true">{l.slice(0, 60).map((x, i) => <span key={`${x}${i}`} className="ck-chip">{x}</span>)}</div>
      <small className={AYUDA}>{hint} {nf(l.length)} de 60.</small>
    </Tarjeta>
  );
}

export function Inventario() {
  const s = useSeccion('inventario');
  return (
    <MarcoSeccion s={s} titulo="Inventario">{() => {
      const e = s.d!.extra as { articulos: number; stock: [number, number][]; vence: number[] };
      const dv = s.b<number>('inv_dias_por_vencer'), f = Math.max(1.1, Math.min(5, Number(String(s.b<string>('inv_factor_por_reponer')).replace(',', '.')) || 1.5));
      const bajo = e.stock.filter(([a, m]) => a <= m).length, reponer = e.stock.filter(([a, m]) => a > m && a <= m * f).length, vencer = e.vence.filter((d) => d <= dv).length;
      return <>
        <section className={VISTAZO} aria-label="De un vistazo">
          <div className={CELDA_PRINCIPAL}><span className={LOGO_CELDA}><Icono n="warehouse" /></span>
            <div className={CELDA}><small>Inventario</small><b>{nf(e.articulos)} artículos activos</b><span>{nf(s.b<string[]>('inv_areas').length)} áreas · {nf(s.b<string[]>('inv_unidades').length)} unidades</span></div></div>
          <div className={CELDA}><small>Con estas reglas, hoy</small><b className="cfg-inv-n"><span className="is-warn">{nf(reponer)}</span> por reponer · <span className="is-danger">{nf(bajo)}</span> bajo mínimo</b><span>de {nf(e.stock.length)} con mínimo definido</span></div>
          <div className={CELDA}><small>Por vencer</small><b className="cfg-inv-n"><span className="is-warn">{nf(vencer)}</span> en {dv} días</b><span>artículos con existencia y fecha de vencimiento</span></div>
        </section>
        <Tarjeta id="cfgInvAlertas" icono="bell-ring" tinte="teal" titulo="Alertas de existencia" desc="Cuándo un artículo pasa a «Por reponer» o «Por vencer» en el Pulso del inventario"
          extra={<Link className="ck-btn ck-btn--ghost ck-btn--sm" to="/inventario"><Icono n="warehouse" /> Abrir inventario</Link>}>
          <div className="cfg-inv-grid">
            <label className="ck-field"><Rotulo>Avisar vencimientos con anticipación de</Rotulo>
              <span className="cfg-sufijo"><input type="number" className="ck-input" min={7} max={365} value={dv} onChange={(x) => s.poner('inv_dias_por_vencer', Math.max(7, Math.min(365, Math.round(Number(x.target.value)) || 7)))} /><em>días</em></span>
              <small className={AYUDA}>Solo artículos con existencia y fecha de vencimiento.</small></label>
            <label className="ck-field"><Rotulo>«Por reponer» cuando la existencia baja de</Rotulo>
              <span className="cfg-sufijo"><input type="number" className="ck-input" min={1.1} max={5} step={0.05} value={s.b<string>('inv_factor_por_reponer')} onChange={(x) => s.poner('inv_factor_por_reponer', x.target.value)} /><em>× el mínimo</em></span>
              <small className={AYUDA}>Ej.: con mínimo 10 → «Por reponer» desde {Math.round(10 * f * 10) / 10} unidades; «Bajo mínimo» desde 10.</small></label>
          </div>
          <div className="cfg-inv-escala" aria-hidden="true"><span className="is-danger">Bajo mínimo<small>≤ mínimo</small></span><span className="is-warn">Por reponer<small>≤ {f.toFixed(2).replace(/\.?0+$/, '')} × mínimo</small></span><span className="is-ok">Bien<small>por encima</small></span></div>
        </Tarjeta>
        <div className="cfg-inv-dos">
          <Lista s={s} k="inv_areas" id="cfgInvAreas" icono="map-pin" tinte="indigo" titulo="Áreas del centro" desc="Destinos de las salidas y consumo por área" hint="Una por línea. Las áreas ya usadas en movimientos anteriores se conservan en el historial." />
          <Lista s={s} k="inv_unidades" id="cfgInvUnidades" icono="ruler" tinte="amber" titulo="Unidades de medida" desc="Sugerencias al crear un artículo" hint="Una por línea. Las unidades que ya tienen los artículos siguen apareciendo." />
        </div>
      </>;
    }}</MarcoSeccion>
  );
}
