import { useEffect, useRef, useState } from 'react';
import type { ArticuloInv, LoteInv } from '@ecovita/shared';
import { BotonIcono, CajaBusqueda, Campo, Codigo, Fecha, Icono, Seleccion, toast } from '@/kit';
import { CajaIcono } from '@/components/ecognia/Insignias';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { SUB } from './clases';
import { buscar, lotes as pedirLotes, type TipoMovUi } from './api';
import { Escaner, hayCamara } from './Escaner';
import { cant, rd } from './util';

/**
 * Líneas del comprobante: buscar por nombre o código (Enter con el código exacto o el de barras lo agrega solo: lector USB),
 * escanear con la cámara, y por línea cantidad, costo, lote y vencimiento (entradas). En salidas y transferencias se ve lo que hay
 * en el almacén de origen y se puede elegir el lote (por defecto, el que vence primero: FEFO); avisa si no alcanza.
 */
export interface LineaMov { a: ArticuloInv; cantidad: string; costo: string; lote: string; vencimiento: string; lote_id: string }
interface Props { tipo: TipoMovUi; almacen: number; lineas: LineaMov[]; setLineas: (l: LineaMov[]) => void; /** Orden de compra: sin lote ni vencimiento (se ponen al recibir). */ compra?: boolean }
export const nuevaLinea = (a: ArticuloInv, cantidad = 1, loteId = 0): LineaMov => ({ a, cantidad: cantidad > 0 ? String(cantidad) : '1', costo: a.costo_unitario ? String(Math.round(a.costo_unitario * 100) / 100) : '', lote: '', vencimiento: '', lote_id: loteId ? String(loteId) : '' });
/** Lista de resultados de la búsqueda, debajo del campo. */
const LISTA = 'absolute inset-x-0 top-full z-20 m-0 mt-1 grid max-h-72 list-none gap-0.5 overflow-y-auto rounded-lg border border-border bg-popover p-1 shadow-lg';
const OPCION = 'flex cursor-pointer items-center gap-2 rounded-md px-2 py-2 hover:bg-muted';
const fdo = (f: string | null) => (f ? f.split('-').reverse().join('/') : 'sin vencimiento');

export function Lineas({ tipo, almacen, lineas, setLineas, compra }: Props) {
  const [q, setQ] = useState(''), [res, setRes] = useState<ArticuloInv[]>([]), [abierto, setAbierto] = useState(false), [cam, setCam] = useState(false), [act, setAct] = useState(0);
  const inp = useRef<HTMLInputElement>(null), ent = tipo === 'entrada', [lts, setLts] = useState<Record<string, LoteInv[]>>({});
  const ids = lineas.map((l) => l.a.id).join(',');
  useEffect(() => { // lotes de cada artículo en el almacén de origen
    if (ent) return;
    for (const l of lineas) { const k = `${l.a.id}:${almacen}`; if (!lts[k]) void pedirLotes(l.a.id, almacen).then((x) => setLts((m) => ({ ...m, [k]: x }))).catch(() => undefined); }
  }, [ids, almacen, ent]); // eslint-disable-line react-hooks/exhaustive-deps
  const hayEn = (l: LineaMov) => { const xs = lts[`${l.a.id}:${almacen}`]; if (!xs) return null; return l.lote_id ? xs.find((x) => String(x.id) === l.lote_id)?.cantidad ?? 0 : xs.reduce((s, x) => s + x.cantidad, 0); };
  useEffect(() => {
    if (q.trim().length < 2) { setRes([]); return; }
    const t = window.setTimeout(() => void buscar(q.trim()).then((r) => { setRes(r); setAct(0); setAbierto(true); }).catch(() => setRes([])), 220);
    return () => window.clearTimeout(t);
  }, [q]);
  const agregar = (a: ArticuloInv) => {
    const i = lineas.findIndex((l) => l.a.id === a.id);
    if (i >= 0) { setLineas(lineas.map((l, j) => (j === i ? { ...l, cantidad: String((Number(l.cantidad) || 0) + 1) } : l))); toast('info', `«${a.nombre}»: +1`); }
    else if (!ent && a.stock_actual <= 0) toast('warn', `«${a.nombre}» no tiene existencias.`);
    else setLineas([...lineas, nuevaLinea(a)]);
    setQ(''); setRes([]); setAbierto(false); inp.current?.focus();
  };
  const exacto = async (c: string) => {
    const r = await buscar(c).catch(() => []), x = r.find((a) => a.codigo.toUpperCase() === c.toUpperCase() || a.codigo_barras === c);
    if (x) agregar(x); else toast('warn', `No hay ningún artículo activo con el código «${c}».`);
  };
  const poner = (i: number, c: Partial<LineaMov>) => setLineas(lineas.map((l, j) => (j === i ? { ...l, ...c } : l)));
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-start gap-2">
        <CajaBusqueda clase="min-w-0 flex-1">
          <Input ref={inp} className="pl-10" type="search" value={q} placeholder="Busca o escanea un artículo (nombre, código o código de barras)…" aria-label="Agregar artículo" autoComplete="off"
            role="combobox" aria-expanded={abierto && res.length > 0} aria-controls="ivBusRes" aria-activedescendant={abierto && res[act] ? `ivBus${res[act]!.id}` : undefined}
            onChange={(e) => setQ(e.target.value)} onBlur={() => window.setTimeout(() => setAbierto(false), 150)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') { e.preventDefault(); setAct((x) => Math.min(res.length - 1, x + 1)); }
              if (e.key === 'ArrowUp') { e.preventDefault(); setAct((x) => Math.max(0, x - 1)); }
              if (e.key === 'Enter') { e.preventDefault(); const t = q.trim(); if (!t) return; const x = res.find((a) => a.codigo.toUpperCase() === t.toUpperCase() || a.codigo_barras === t); if (x) agregar(x); else if (res[act] && abierto) agregar(res[act]!); else void exacto(t); }
              if (e.key === 'Escape') setAbierto(false);
            }} />
          {abierto && res.length > 0 && <ul className={LISTA} id="ivBusRes" role="listbox" aria-label="Artículos encontrados">{res.map((a, i) => (
            <li key={a.id} id={`ivBus${a.id}`} role="option" aria-selected={i === act} className={cn(OPCION, i === act && 'bg-muted')} onMouseDown={(e) => { e.preventDefault(); agregar(a); }}>
              <CajaIcono icono={a.cat_ico} color={a.cat_color} />
              <span className="grid min-w-0"><b className="truncate text-sm">{a.nombre}</b><small className={SUB}><Codigo>{a.codigo}</Codigo> · Hay {cant(a.stock_actual)} {a.unidad}{a.ubicacion ? ` · ${a.ubicacion}` : ''}</small></span></li>))}</ul>}
        </CajaBusqueda>
        {hayCamara() && <BotonIcono icono="scan-barcode" etiqueta="Escanear con la cámara" onClick={() => setCam(true)} />}
      </div>
      {lineas.length ? <ol className="m-0 flex list-none flex-col gap-2 p-0">{lineas.map((l, i) => {
        const c = Number(l.cantidad) || 0, hay = ent ? l.a.stock_actual : hayEn(l), falta = !ent && hay != null && c > hay, costo = ent ? Number(l.costo) || l.a.costo_unitario : l.a.costo_unitario;
        const xs = lts[`${l.a.id}:${almacen}`] ?? [];
        return (
          <li key={l.a.id} className={cn('grid grid-cols-2 items-end gap-2 rounded-lg border p-4 lg:grid-cols-iv-linea', ent && !compra && 'lg:grid-cols-iv-linea-ent', ent && compra && 'lg:grid-cols-iv-oc',
            falta ? 'border-destructive bg-destructive/5' : 'border-border bg-card')}>
            <span className="col-span-full flex min-w-0 items-center gap-2 self-center lg:col-span-1"><CajaIcono icono={l.a.cat_ico} color={l.a.cat_color} /><span className="grid min-w-0"><b className="truncate text-sm">{l.a.nombre}</b>
              <small className={falta ? 'text-xs font-bold text-destructive-texto' : SUB}><Codigo>{l.a.codigo}</Codigo> · {hay == null ? '…' : `Hay ${cant(hay)} ${l.a.unidad}${ent ? '' : ' aquí'}`}{compra && l.a.sugerido > 0 ? ` · sugerido ${cant(l.a.sugerido)}` : ''}{falta ? ' · no alcanza' : ''}</small></span></span>
            <Campo etiqueta="Cantidad" type="number" min="0.01" step="0.01" inputMode="decimal" value={l.cantidad} max={!ent ? l.a.stock_actual : undefined}
              onChange={(e) => poner(i, { cantidad: e.target.value })} aria-label={`Cantidad de ${l.a.nombre}`} />
            {!ent && <Seleccion etiqueta="Lote" aria-label={`Lote de ${l.a.nombre}`} valor={l.lote_id} onCambiar={(v) => poner(i, { lote_id: v })}
              opciones={[{ valor: '', etiqueta: 'El que vence primero' }, ...xs.map((x) => ({ valor: String(x.id), etiqueta: `${x.lote || 'Sin lote'} · ${fdo(x.vencimiento)} · ${cant(x.cantidad)}` }))]} />}
            {ent && <>
              <Campo etiqueta="Costo RD$" type="number" min="0" step="0.01" inputMode="decimal" value={l.costo} placeholder={String(l.a.costo_unitario)} onChange={(e) => poner(i, { costo: e.target.value })} aria-label={`Costo de ${l.a.nombre}`} />
              {!compra && <Campo etiqueta="Lote" value={l.lote} maxLength={60} placeholder="Opcional" onChange={(e) => poner(i, { lote: e.target.value })} aria-label={`Lote de ${l.a.nombre}`} />}
              {!compra && <Fecha etiqueta="Vence" valor={l.vencimiento} onCambiar={(v) => poner(i, { vencimiento: v })} />}
            </>}
            <span className="grid text-left tabular-nums lg:text-right"><small className={SUB}>Subtotal</small><b className="text-sm">{rd(c * costo)}</b></span>
            <BotonIcono icono="x" etiqueta={`Quitar ${l.a.nombre}`} onClick={() => setLineas(lineas.filter((_, j) => j !== i))} />
          </li>);
      })}</ol> : <p className="m-0 flex items-center justify-center gap-2 rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground [&>svg]:size-4 [&>svg]:flex-none"><Icono n="scan-barcode" /> Agrega artículos buscándolos o escaneando su código. Puedes registrar varios en el mismo comprobante.</p>}
      <Escaner abierto={cam} onCerrar={() => setCam(false)} onCodigo={(c) => { setCam(false); void exacto(c); }} />
    </div>
  );
}
