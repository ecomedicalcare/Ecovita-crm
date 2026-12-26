import { useEffect, useState } from 'react';
import { CAT_INFO, RANGOS_BITACORA, type CatBitacora, type DatosBitacora, type FiltrosBitacora, type RangoBitacora } from '@ecovita/shared';
import { Boton, BotonIcono, Buscador, Campo, Cargando, Icono, Interruptor, Lista, ListaBarras, Seleccion, Tarjeta, TarjetasCifra, abrirMenu, cambioCifra, nf, toast, type Cifra } from '@/kit';
import { AreaApilada } from '@/kit/graficas/AreaApilada';
import { Chip } from '@/components/ecognia/Chips';
import { cn } from '@/lib/utils';
import { CHIPS, SUBTITULO } from '../clases';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';
import { DetalleBitacora } from './Detalle';
import { TablaBitacora } from './Tabla';

/**
 * Seguridad y accesos › Bitácora (pestaña nueva, Carlos 24-nov-2026) = «Ver logs» del CRM: rango (con comparación con el
 * período anterior), en vivo, filtros por persona, módulo, acción y categoría, búsqueda, KPIs, actividad por día y por
 * categoría, módulos y personas más activos, la lista con el detalle (antes / después) y exportar a Excel o CSV.
 */
const CATS = ['critica', 'seguridad', 'cambio', 'consulta', 'otro'] as const;
/** Cifras de arriba: clave, etiqueta, ícono y si «más es peor» (críticos y accesos fallidos). */
const K: [keyof DatosBitacora['kpis'], string, string, boolean][] = [['total', 'Eventos', 'activity', false], ['usuarios', 'Personas', 'users-round', false],
  ['criticas', 'Críticos', 'triangle-alert', true], ['logins', 'Inicios de sesión', 'log-in', false], ['fallidos', 'Accesos fallidos', 'shield-alert', true], ['ips', 'Redes (IP)', 'globe', false]];
const fd = (f: string) => f.split('-').reverse().join('/');
/** Caja de una gráfica o lista de la bitácora (título pequeño arriba). */
const CAJA = 'min-w-0 gap-3 p-4';

export function Bitacora() {
  const [f, setF] = useState<FiltrosBitacora>(api.F0), [q, setQ] = useState(''), [vivo, setVivo] = useState(false), [ver, setVer] = useState<number | null>(null);
  const poner = (x: Partial<FiltrosBitacora>) => setF((o) => ({ ...o, page: 1, tras: '', ...x }));
  useEffect(() => { const t = window.setTimeout(() => { if (q.trim() !== f.q) poner({ q: q.trim() }); }, 350); return () => window.clearTimeout(t); }, [q]); // eslint-disable-line react-hooks/exhaustive-deps
  const { datos: d, error, recargar } = useConsulta(api.clave(f), () => api.leer(f), { mantener: true });
  useEffect(() => { if (!vivo) return; const t = window.setInterval(() => recargar(), 30_000); return () => window.clearInterval(t); }, [vivo, recargar]);
  const filtrado = !!(f.usuario || f.modulo || f.accion || f.cat || f.q);
  const exp = (b: HTMLElement) => abrirMenu(b, [
    { ico: 'sheet', txt: 'Excel (.xlsx)', fn: () => void api.exportar(f, 'xlsx').then((n) => toast('ok', `${nf(n)} ${n === 1 ? 'registro exportado' : 'registros exportados'}.`)).catch((e: Error) => toast('error', e.message)) },
    { ico: 'file-text', txt: 'CSV', fn: () => void api.exportar(f, 'csv').then((n) => toast('ok', `${nf(n)} ${n === 1 ? 'registro exportado' : 'registros exportados'}.`)).catch((e: Error) => toast('error', e.message)) }]);
  const cifras: Cifra[] = d ? K.map(([k, l, ic, inv]) => { const x = d.kpis[k]; return { icono: ic, etiqueta: l, valor: nf(x.v), alerta: inv && x.v > 0,
    cambio: cambioCifra(x.delta, { sufijo: ' vs. anterior', inv }), nota: x.delta === null ? `desde el ${fd(d.rango.desde)}` : x.delta === 0 ? 'igual que el período anterior' : undefined }; }) : [];
  return (
    <div className="flex min-w-0 flex-col gap-6">
      <Tarjeta clase="gap-4 p-4" aria-label="Rango y filtros">
        <div className={CHIPS} role="radiogroup" aria-label="Rango">{(Object.entries(RANGOS_BITACORA) as [RangoBitacora, string][]).map(([k, l]) => (
          <Chip key={k} role="radio" aria-checked={f.rango === k} seleccionado={f.rango === k} onClick={() => poner({ rango: k })}>{l}</Chip>))}</div>
        {f.rango === 'custom' && <div className="flex flex-wrap items-center gap-2"><Campo type="date" className="w-44" value={f.desde} aria-label="Desde" onChange={(e) => poner({ desde: e.target.value })} /><span>a</span>
          <Campo type="date" className="w-44" value={f.hasta} aria-label="Hasta" onChange={(e) => poner({ hasta: e.target.value })} /></div>}
        <div className="flex min-w-0 flex-wrap items-center gap-2 max-sm:[&>*]:basis-full">
          <Buscador clase="min-w-0 grow-2 basis-64" valor={q} onCambiar={setQ} placeholder="Descripción, acción, módulo, IP o persona…" etiqueta="Buscar en la bitácora" />
          <Seleccion className="min-w-0 flex-1 basis-40" valor={f.usuario} aria-label="Persona" onCambiar={(v) => poner({ usuario: v })} opciones={[{ valor: '', etiqueta: 'Todas las personas' }, ...(d?.opciones.usuarios.map((u) => ({ valor: String(u.id), etiqueta: u.nombre })) ?? [])]} />
          <Seleccion className="min-w-0 flex-1 basis-40" valor={f.modulo} aria-label="Módulo" onCambiar={(v) => poner({ modulo: v })} opciones={[{ valor: '', etiqueta: 'Todos los módulos' }, ...(d?.opciones.modulos.map((m) => ({ valor: m, etiqueta: m })) ?? [])]} />
          <Seleccion className="min-w-0 flex-1 basis-40" valor={f.accion} aria-label="Acción" onCambiar={(v) => poner({ accion: v })} opciones={[{ valor: '', etiqueta: 'Todas las acciones' }, ...(d?.opciones.acciones.map((m) => ({ valor: m, etiqueta: m })) ?? [])]} />
          {filtrado && <BotonIcono icono="filter-x" etiqueta="Quitar filtros" onClick={() => { setQ(''); setF({ ...api.F0, rango: f.rango, desde: f.desde, hasta: f.hasta }); }} />}
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-2">{CATS.map((c) => { const [l, col, ic] = CAT_INFO[c as CatBitacora]; return (
          <Chip key={c} icono={ic} color={col} seleccionado={f.cat === c} aria-pressed={f.cat === c} onClick={() => poner({ cat: f.cat === c ? '' : c })}>{l}</Chip>); })}
          <span className="sm:ml-auto"><Interruptor checked={vivo} onChange={(e) => setVivo(e.target.checked)} aria-label="En vivo" etiqueta={<small className="inline-flex items-center gap-1.5">
            <i className={cn('size-2 rounded-full', vivo ? 'bg-ok animable:animate-pulse' : 'bg-border')} /> En vivo (30 s)</small>} /></span></div>
      </Tarjeta>
      {error && !d ? <p className="text-muted-foreground">{String(error)}</p> : !d ? <Cargando n={3} /> : <>
        <TarjetasCifra cifras={cifras} etiqueta="Resumen" />
        <div className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-cfg-vistazo">
          <Tarjeta clase={cn(CAJA, 'md:col-span-2 xl:col-span-1')}><h4 className={cn(SUBTITULO, 'flex items-center gap-1.5 [&_svg]:size-4')}><Icono n="chart-area" /> Actividad por día</h4>
            <AreaApilada etiqueta="Actividad por día y por categoría" etiquetas={d.serie.map((x) => fd(x.d).slice(0, 5))}
              series={CATS.map((c) => ({ nombre: CAT_INFO[c][0], color: CAT_INFO[c][1], valores: d.serie.map((x) => x[c]) }))} className="h-56" /></Tarjeta>
          <Tarjeta clase={CAJA}><h4 className={cn(SUBTITULO, 'flex items-center gap-1.5 [&_svg]:size-4')}><Icono n="layout-grid" /> Módulos</h4>
            <ListaBarras etiqueta="Módulos más activos" vacio="Sin actividad" filas={d.modulos.map((m) => ({ clave: m.k, etiqueta: m.k, n: m.n, texto: nf(m.n), onClick: () => poner({ modulo: m.k }), titulo: 'Filtrar por este módulo' }))} /></Tarjeta>
          <Tarjeta clase={CAJA}><h4 className={cn(SUBTITULO, 'flex items-center gap-1.5 [&_svg]:size-4')}><Icono n="users-round" /> Personas más activas</h4>
            {d.top.length ? <ul className="m-0 grid list-none gap-1 p-0">{d.top.map((u) => <li key={u.id}><button type="button" className="flex w-full min-w-0 items-center gap-2 rounded-md border-0 bg-transparent px-1.5 py-1 text-left text-foreground hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none" onClick={() => poner({ usuario: String(u.id) })}>
              <span className="grid size-8 flex-none place-items-center rounded-full bg-primary text-2xs font-extrabold text-primary-foreground">{u.nombre.slice(0, 2).toUpperCase()}</span>
              <span className="flex min-w-0 flex-col"><b className="truncate text-sm">{u.nombre}</b><small className="text-xs text-muted-foreground">{nf(u.n)} evento(s){u.crit ? ` · ${u.crit} crítico(s)` : ''}</small></span></button></li>)}</ul>
              : <p className="m-0 text-sm text-muted-foreground">Sin actividad</p>}</Tarjeta>
        </div>
        <Lista etiqueta="Eventos de la bitácora">
          <div className="flex min-w-0 flex-wrap items-center gap-2 border-b border-border p-4"><span className="text-sm text-muted-foreground"><b className="text-foreground">{nf(d.total)}</b> evento(s) · del {fd(d.rango.desde)} al {fd(d.rango.hasta)}</span>
            <div className="ml-auto flex items-center gap-2"><BotonIcono icono="refresh-cw" etiqueta="Actualizar" onClick={() => recargar()} /><Boton variante="ghost" tamano="sm" icono="download" disabled={!d.total} onClick={(e) => exp(e.currentTarget)}>Exportar</Boton></div></div>
          <TablaBitacora d={d} ver={setVer} persona={(uid) => poner({ usuario: String(uid) })} ir={(p) => setF((o) => ({ ...o, page: p, tras: p === o.page + 1 ? d.sig : '' }))} />
        </Lista>
      </>}
      <DetalleBitacora id={ver} onCerrar={() => setVer(null)} />
    </div>
  );
}
