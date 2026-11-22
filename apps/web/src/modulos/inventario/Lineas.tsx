import { useEffect, useRef, useState } from 'react';
import type { ArticuloInv, LoteInv } from '@ecovita/shared';
import { BotonIcono, Icono, toast } from '@/kit';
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
    <div className="iv-lineas">
      <div className="iv-buscar">
        <div className="ck-search"><Icono n="search" />
          <input ref={inp} className="ck-input" type="search" value={q} placeholder="Busca o escanea un artículo (nombre, código o código de barras)…" aria-label="Agregar artículo" autoComplete="off"
            role="combobox" aria-expanded={abierto && res.length > 0} aria-controls="ivBusRes" onChange={(e) => setQ(e.target.value)} onBlur={() => window.setTimeout(() => setAbierto(false), 150)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') { e.preventDefault(); setAct((x) => Math.min(res.length - 1, x + 1)); }
              if (e.key === 'ArrowUp') { e.preventDefault(); setAct((x) => Math.max(0, x - 1)); }
              if (e.key === 'Enter') { e.preventDefault(); const t = q.trim(); if (!t) return; const x = res.find((a) => a.codigo.toUpperCase() === t.toUpperCase() || a.codigo_barras === t); if (x) agregar(x); else if (res[act] && abierto) agregar(res[act]!); else void exacto(t); }
              if (e.key === 'Escape') setAbierto(false);
            }} />
          {abierto && res.length > 0 && <ul className="ck-ac iv-ac" id="ivBusRes" role="listbox">{res.map((a, i) => (
            <li key={a.id} role="option" aria-selected={i === act} className={`ck-ac__item${i === act ? ' is-hl' : ''}`} onMouseDown={(e) => { e.preventDefault(); agregar(a); }}>
              <span className="iv-ac__ico" style={{ ['--k' as string]: a.cat_color }}><Icono n={a.cat_ico} /></span>
              <span className="ck-ac__t"><b>{a.nombre}</b><small><span className="ck-code">{a.codigo}</span> · Hay {cant(a.stock_actual)} {a.unidad}{a.ubicacion ? ` · ${a.ubicacion}` : ''}</small></span></li>))}</ul>}
        </div>
        {hayCamara() && <BotonIcono icono="scan-barcode" etiqueta="Escanear con la cámara" onClick={() => setCam(true)} />}
      </div>
      {lineas.length ? <ol className={`iv-lins${ent ? ' is-ent' : ''}${compra ? ' is-oc' : ''}`}>{lineas.map((l, i) => {
        const c = Number(l.cantidad) || 0, hay = ent ? l.a.stock_actual : hayEn(l), falta = !ent && hay != null && c > hay, costo = ent ? Number(l.costo) || l.a.costo_unitario : l.a.costo_unitario;
        const xs = lts[`${l.a.id}:${almacen}`] ?? [];
        return (
          <li key={l.a.id} className={`iv-lin${falta ? ' is-falta' : ''}`} style={{ ['--k' as string]: l.a.cat_color }}>
            <span className="iv-lin__art"><span className="iv-ac__ico"><Icono n={l.a.cat_ico} /></span><span><b>{l.a.nombre}</b>
              <small><span className="ck-code">{l.a.codigo}</span> · {hay == null ? '…' : `Hay ${cant(hay)} ${l.a.unidad}${ent ? '' : ' aquí'}`}{compra && l.a.sugerido > 0 ? ` · sugerido ${cant(l.a.sugerido)}` : ''}{falta ? ' · no alcanza' : ''}</small></span></span>
            <label className="iv-lin__f"><span>Cantidad</span><input className="ck-input" type="number" min="0.01" step="0.01" inputMode="decimal" value={l.cantidad} max={!ent ? l.a.stock_actual : undefined}
              onChange={(e) => poner(i, { cantidad: e.target.value })} aria-label={`Cantidad de ${l.a.nombre}`} /></label>
            {!ent && <label className="iv-lin__f iv-lin__lote"><span>Lote</span><select className="ck-select" value={l.lote_id} onChange={(e) => poner(i, { lote_id: e.target.value })} aria-label={`Lote de ${l.a.nombre}`}>
              <option value="">El que vence primero</option>{xs.map((x) => <option key={x.id} value={x.id}>{x.lote || 'Sin lote'} · {fdo(x.vencimiento)} · {cant(x.cantidad)}</option>)}</select></label>}
            {ent && <>
              <label className="iv-lin__f"><span>Costo RD$</span><input className="ck-input" type="number" min="0" step="0.01" inputMode="decimal" value={l.costo} placeholder={String(l.a.costo_unitario)} onChange={(e) => poner(i, { costo: e.target.value })} /></label>
              {!compra && <label className="iv-lin__f"><span>Lote</span><input className="ck-input" value={l.lote} maxLength={60} placeholder="Opcional" onChange={(e) => poner(i, { lote: e.target.value })} /></label>}
              {!compra && <label className="iv-lin__f"><span>Vence</span><input className="ck-input ck-date" type="date" value={l.vencimiento} onChange={(e) => poner(i, { vencimiento: e.target.value })} /></label>}
            </>}
            <span className="iv-lin__sub"><small>Subtotal</small><b>{rd(c * costo)}</b></span>
            <BotonIcono icono="x" etiqueta="Quitar línea" onClick={() => setLineas(lineas.filter((_, j) => j !== i))} />
          </li>);
      })}</ol> : <p className="iv-lins__vacio"><Icono n="scan-barcode" /> Agrega artículos buscándolos o escaneando su código. Puedes registrar varios en el mismo comprobante.</p>}
      <Escaner abierto={cam} onCerrar={() => setCam(false)} onCodigo={(c) => { setCam(false); void exacto(c); }} />
    </div>
  );
}
