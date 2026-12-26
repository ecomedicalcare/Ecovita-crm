import { useEffect, useState } from 'react';
import { BotonEnlace, CampoArea, CampoNumero, Icono, nf } from '@/kit';
import { cn } from '@/lib/utils';
import { Tarjeta } from '../empresa/piezas';
import { MarcoSeccion, useSeccion, type Seccion } from './useSeccion';
import { AYUDA, CAMPOS, CELDA, FICHA, CELDA_PRINCIPAL, LOGO_CELDA, VISTAZO } from '../clases';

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
      <CampoArea rows={9} maxLength={3000} value={txt} aria-label={`${titulo}, una por línea`}
        onChange={(e) => { setTxt(e.target.value); s.poner(k, partir(e.target.value)); }} />
      <div className="mt-2 flex max-h-28 flex-wrap gap-1 overflow-auto" aria-hidden="true">{l.slice(0, 60).map((x, i) => <span key={`${x}${i}`} className={FICHA}>{x}</span>)}</div>
      <small className={AYUDA}>{hint} {nf(l.length)} de 60.</small>
    </Tarjeta>
  );
}

export function Inventario() {
  const s = useSeccion('inventario');
  return (
    <MarcoSeccion s={s} titulo="inventario">{() => {
      const e = s.d!.extra as { articulos: number; stock: [number, number][]; vence: number[] };
      const dv = s.b<number>('inv_dias_por_vencer'), f = Math.max(1.1, Math.min(5, Number(String(s.b<string>('inv_factor_por_reponer')).replace(',', '.')) || 1.5));
      const bajo = e.stock.filter(([a, m]) => a <= m).length, reponer = e.stock.filter(([a, m]) => a > m && a <= m * f).length, vencer = e.vence.filter((d) => d <= dv).length;
      return <>
        <section className={VISTAZO} aria-label="De un vistazo">
          <div className={CELDA_PRINCIPAL}><span className={LOGO_CELDA}><Icono n="warehouse" /></span>
            <div className={CELDA}><small>Inventario</small><b>{nf(e.articulos)} artículos activos</b><span>{nf(s.b<string[]>('inv_areas').length)} áreas · {nf(s.b<string[]>('inv_unidades').length)} unidades</span></div></div>
          <div className={CELDA}><small>Con estas reglas, hoy</small><b><em className="text-aviso-texto not-italic">{nf(reponer)}</em> por reponer · <em className="text-destructive-texto not-italic">{nf(bajo)}</em> bajo mínimo</b><span>de {nf(e.stock.length)} con mínimo definido</span></div>
          <div className={CELDA}><small>Por vencer</small><b><em className="text-aviso-texto not-italic">{nf(vencer)}</em> en {dv} días</b><span>artículos con existencia y fecha de vencimiento</span></div>
        </section>
        <Tarjeta id="cfgInvAlertas" icono="bell-ring" tinte="teal" titulo="Alertas de existencia" desc="Cuándo un artículo pasa a «Por reponer» o «Por vencer» en el Pulso del inventario"
          extra={<BotonEnlace variante="ghost" tamano="sm" icono="warehouse" href="/inventario">Abrir inventario</BotonEnlace>}>
          <div className={CAMPOS}>
            <CampoNumero etiqueta="Avisar vencimientos con anticipación de" unidad="días" min={7} max={365} valor={dv} ayuda="Solo artículos con existencia y fecha de vencimiento."
              onCambiar={(v) => s.poner('inv_dias_por_vencer', Math.max(7, Math.min(365, Math.round(Number(v)) || 7)))} />
            <CampoNumero etiqueta="«Por reponer» cuando la existencia baja de" unidad="× el mínimo" decimales min={1.1} max={5} valor={s.b<string>('inv_factor_por_reponer')} onCambiar={(v) => s.poner('inv_factor_por_reponer', v)}
              ayuda={`Ej.: con mínimo 10 → «Por reponer» desde ${Math.round(10 * f * 10) / 10} unidades; «Bajo mínimo» desde 10.`} />
          </div>
          <div className="mt-4 grid grid-cols-3 gap-0.5 overflow-hidden rounded-xl" aria-hidden="true">{([['bg-destructive/12 text-destructive-texto', 'Bajo mínimo', '≤ mínimo'], ['bg-aviso/12 text-aviso-texto', 'Por reponer', `≤ ${f.toFixed(2).replace(/\.?0+$/, '')} × mínimo`], ['bg-ok/12 text-ok-texto', 'Bien', 'por encima']] as const).map(([c, t, d]) =>
            <span key={t} className={cn('flex flex-col px-2.5 py-2 text-xs font-extrabold', c)}>{t}<small className="text-2xs font-semibold text-muted-foreground">{d}</small></span>)}</div>
        </Tarjeta>
        <div className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2">
          <Lista s={s} k="inv_areas" id="cfgInvAreas" icono="map-pin" tinte="indigo" titulo="Áreas del centro" desc="Destinos de las salidas y consumo por área" hint="Una por línea. Las áreas ya usadas en movimientos anteriores se conservan en el historial." />
          <Lista s={s} k="inv_unidades" id="cfgInvUnidades" icono="ruler" tinte="amber" titulo="Unidades de medida" desc="Sugerencias al crear un artículo" hint="Una por línea. Las unidades que ya tienen los artículos siguen apareciendo." />
        </div>
      </>;
    }}</MarcoSeccion>
  );
}
