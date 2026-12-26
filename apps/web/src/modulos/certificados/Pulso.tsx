import type { PulsoCert } from '@ecovita/shared';
import { Cargando, CeldaResumen, Icono, ListaBarras, Resumen, type Cifra, nf } from '@/kit';
import { SelloApostilla } from './SelloApostilla';
import { VIGENCIAS } from './clases';
import { DIAS_POR_VENCER, LISTA_TIPOS, TIPOS } from './util';

/**
 * Pulso de Certificados en el panel «Resumen» (plantilla de página, Carlos 9-dic-2026): salud de las vigencias, tipos más
 * emitidos en 90 días y las apostillas del MIREX con los destinos del mes. Cada barra filtra la lista. Arriba de la
 * página quedan solo las cifras clave.
 */
type Filtro = { estado?: string; tipo?: string; apostilla?: string };

export function PulsoCertificados({ d, filtrar }: { d: PulsoCert | undefined; filtrar: (c: Filtro) => void }) {
  if (!d) return <Resumen ocupado><Cargando /></Resumen>;
  return (
    <Resumen>
      <CeldaResumen titulo="Salud de las vigencias">
        <ListaBarras etiqueta="Certificados por vigencia" vacio="Sin certificados emitidos." filas={VIGENCIAS.map(([k, l, c, est]) => ({ clave: k, etiqueta: l, n: d.vig[k], texto: nf(d.vig[k]), color: c,
          onClick: d.vig[k] ? () => filtrar({ estado: est }) : undefined }))} />
        {d.vig.por_vencer > 0 && <p className="m-0 flex items-center gap-2 text-xs text-aviso-texto [&>svg]:size-4"><Icono n="refresh-cw" /> {d.vig.por_vencer} vencen en {DIAS_POR_VENCER} días o menos: renuévalos desde su menú.</p>}
      </CeldaResumen>
      <CeldaResumen titulo="Tipos más emitidos · 90 días">
        <ListaBarras etiqueta="Certificados por tipo" vacio="Sin certificados en 90 días." filas={LISTA_TIPOS.map((k) => ({ clave: k, etiqueta: TIPOS[k].corto, n: d.por_tipo[k] ?? 0,
          texto: nf(d.por_tipo[k] ?? 0), color: TIPOS[k].color, onClick: d.por_tipo[k] ? () => filtrar({ tipo: k }) : undefined }))} />
      </CeldaResumen>
      <CeldaResumen titulo="Apostillas · MIREX">
        <div className="flex min-w-0 items-center gap-4">
          <SelloApostilla estado={d.apostilla.pendientes ? 'pendiente' : 'listo'} tam={48} animar={false} />
          <ListaBarras etiqueta="Apostillas" vacio="" filas={[
            { clave: 'pendiente', etiqueta: 'Esperando al MIREX', n: d.apostilla.pendientes, texto: nf(d.apostilla.pendientes), onClick: () => filtrar({ apostilla: 'pendiente' }) },
            { clave: 'apostillado', etiqueta: 'Apostillados', n: d.apostilla.apostillados, texto: nf(d.apostilla.apostillados), onClick: () => filtrar({ apostilla: 'apostillado' }) },
            { clave: 'pedida', etiqueta: 'Pedidas este mes', n: d.apostilla.mes, texto: nf(d.apostilla.mes), onClick: () => filtrar({ apostilla: 'pedida' }) }]} />
        </div>
        {d.destinos.length > 0 && <p className="m-0 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground [&>svg]:size-4" aria-label="Destinos del mes">
          <Icono n="plane" />{d.destinos.map((x) => <span key={x.pais}>{x.pais} <b className="text-foreground tabular-nums">{x.n}</b></span>)}</p>}
      </CeldaResumen>
    </Resumen>
  );
}

/** Cifras clave de la franja de arriba; «Por vencer» y «Apostillas» filtran la lista. */
export function cifrasCert(d: PulsoCert | undefined, filtrar: (c: Filtro) => void): Cifra[] {
  const n = (x: number | undefined) => (x === undefined ? '—' : nf(x));
  const tend = d?.mes_ant ? Math.round(((d.mes - d.mes_ant) / d.mes_ant) * 100) : null;
  return [
    { icono: 'scroll-text', etiqueta: tend === null ? 'Emitidos este mes' : `este mes · ${tend >= 0 ? '+' : ''}${tend} % vs. el pasado`, valor: n(d?.mes) },
    { icono: 'calendar-days', etiqueta: 'Hoy', valor: n(d?.hoy) },
    { icono: 'hourglass', etiqueta: 'Por vencer', valor: n(d?.vig.por_vencer), onClick: () => filtrar({ estado: 'por_vencer' }) },
    { icono: 'stamp', etiqueta: 'Apostillas esperando', valor: n(d?.apostilla.pendientes), onClick: () => filtrar({ apostilla: 'pendiente' }) },
  ];
}
